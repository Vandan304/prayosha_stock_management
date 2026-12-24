import { Router } from 'express';
import {
  handleGetAdminItemByObjectId,
  handleGetAdminQrDetails,
  handleGetAdminQrImage,
  handleGetPublicQrDetails,
} from '../controllers/qrController.js';
import { authorizeAdmin, protect, qrLimiter } from '../middleware/authMiddleware.js';

const router = Router();

// Public QR endpoint (strictly opaque token confirmation — never exposes inventory details)
router.get('/public/:token', qrLimiter, handleGetPublicQrDetails);

// Admin QR endpoints (require valid Admin session)
router.get('/admin/by-object-id/:objectId', qrLimiter, protect, authorizeAdmin, handleGetAdminItemByObjectId);
router.get('/admin/:token', qrLimiter, protect, authorizeAdmin, handleGetAdminQrDetails);
router.get('/admin/:token/image', protect, authorizeAdmin, handleGetAdminQrImage);

export default router;
