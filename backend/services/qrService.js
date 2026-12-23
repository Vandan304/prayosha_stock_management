import QRCode from 'qrcode';
import Item from '../models/Item.js';
import generateQRToken from '../utils/generateQRToken.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isValidTokenFormat = (token) =>
  typeof token === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(token.trim());

const PRODUCTION_FRONTEND_URL = 'https://prayosha-stock-management.vercel.app';

export const buildQrScanUrl = (token) => {
  const firstOrigin = (process.env.FRONTEND_URL || '')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');

  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(firstOrigin);
  const baseUrl =
    !firstOrigin || (process.env.NODE_ENV === 'production' && isLocalhost)
      ? PRODUCTION_FRONTEND_URL
      : firstOrigin;

  return `${baseUrl}/scan/${token}`;
};

export const generateUniqueQrToken = async () => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const token = generateQRToken();
    const exists = await Item.exists({ qrToken: token });
    if (!exists) {
      return token;
    }
  }
  throw new Error('Failed to generate a unique QR token.');
};

export const generateQrPngBuffer = async (token) => {
  const url = buildQrScanUrl(token);
  return QRCode.toBuffer(url, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 300,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
};

export const getAdminItemByQrToken = async (token) => {
  if (!isValidTokenFormat(token)) {
    throw createError('Invalid QR token.', 400);
  }

  const item = await Item.findOne({ qrToken: token.trim() }).populate(
    'category',
    'name prefix isActive'
  );

  if (!item) {
    throw createError('QR code not found or invalid.', 404);
  }

  if (item.status === 'Archived') {
    throw createError(
      `This item (${item.objectId}) is archived and no longer in active stock.`,
      410
    );
  }

  return {
    id: item._id,
    objectId: item.objectId,
    objectName: item.objectName,
    category: item.category?.name || item.categoryNameSnapshot,
    categoryPrefix: item.category?.prefix || item.categoryPrefixSnapshot,
    size: item.size || '',
    grossWeight: item.grossWeight,
    netWeight: item.netWeight,
    purity: item.purity,
    status: item.status,
    notes: item.notes || '',
    qrToken: item.qrToken,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
};

export const getPublicItemByQrToken = async (token) => {
  if (!isValidTokenFormat(token)) {
    throw createError('Invalid QR token.', 400);
  }

  const item = await Item.findOne({ qrToken: token.trim() }).select(
    'objectId objectName status -_id'
  );

  if (!item || item.status === 'Archived') {
    throw createError('Jewellery item not found.', 404);
  }

  // Strictly return ONLY Object ID and Object Name
  return {
    objectId: item.objectId,
    objectName: item.objectName,
  };
};
