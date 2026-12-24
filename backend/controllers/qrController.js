import Item from '../models/Item.js';
import {
  generateQrPngBuffer,
  getAdminItemByObjectId,
  getAdminItemByQrToken,
  getPublicItemByQrToken,
} from '../services/qrService.js';

export const handleGetAdminItemByObjectId = async (req, res, next) => {
  try {
    const data = await getAdminItemByObjectId(req.params.objectId);
    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetAdminQrDetails = async (req, res, next) => {
  try {
    const data = await getAdminItemByQrToken(req.params.token);
    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetPublicQrDetails = async (req, res, next) => {
  try {
    const data = await getPublicItemByQrToken(req.params.token);
    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetAdminQrImage = async (req, res, next) => {
  try {
    const token = req.params.token?.trim();
    const item = await Item.findOne({ qrToken: token }).select('objectId objectName qrToken');

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'QR token not found.',
      });
    }

    const pngBuffer = await generateQrPngBuffer({
      objectId: item.objectId,
      objectName: item.objectName,
    });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).send(pngBuffer);
  } catch (error) {
    return next(error);
  }
};
