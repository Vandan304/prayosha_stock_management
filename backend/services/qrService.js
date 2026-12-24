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

export const buildQrPayload = (qrToken) => String(qrToken || '').trim();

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

export const generateQrPngBuffer = async (qrToken) => {
  const payload = buildQrPayload(qrToken);
  return QRCode.toBuffer(payload, {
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

const isValidObjectIdFormat = (objectId) =>
  typeof objectId === 'string' && /^[A-Z0-9]+-\d+$/i.test(objectId.trim());

const formatAdminItem = (item) => ({
  id: item._id,
  objectId: item.objectId,
  objectName: item.objectName,
  category: item.category?.name || item.categoryNameSnapshot,
  categoryPrefix: item.category?.prefix || item.categoryPrefixSnapshot,
  size: item.size || '',
  grossWeight: item.grossWeight,
  netWeight: item.netWeight,
  purity: item.purity,
  is916: Boolean(item.is916),
  status: item.status,
  notes: item.notes || '',
  rsPrice: item.rsPrice !== undefined && item.rsPrice !== null ? item.rsPrice : null,
  qrToken: item.qrToken,
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
});

export const getAdminItemByObjectId = async (objectId) => {
  if (!isValidObjectIdFormat(objectId)) {
    throw createError('Invalid Object ID format.', 400);
  }

  const normalized = objectId.trim().toUpperCase();
  const item = await Item.findOne({ objectId: normalized }).populate(
    'category',
    'name prefix isActive'
  );

  if (!item) {
    throw createError(`Jewellery item "${normalized}" not found.`, 404);
  }

  if (item.status === 'Archived') {
    throw createError(
      `This item (${item.objectId}) is archived and no longer in active stock.`,
      410
    );
  }

  return formatAdminItem(item);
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

  return formatAdminItem(item);
};

export const getPublicItemByQrToken = async (token) => {
  if (!isValidTokenFormat(token)) {
    throw createError('Invalid QR token.', 400);
  }

  const exists = await Item.exists({ qrToken: token.trim(), status: { $ne: 'Archived' } });
  if (!exists) {
    throw createError('Invalid or unrecognized code.', 404);
  }

  // Strictly opaque response: never expose Object ID, category, weight, size, notes, or price
  return {
    reference: token.trim(),
  };
};
