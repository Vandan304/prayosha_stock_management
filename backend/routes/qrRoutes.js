import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  handleGetAdminItemByObjectId,
  handleGetAdminQrDetails,
  handleGetAdminQrImage,
  handleGetPublicQrDetails,
} from '../controllers/qrController.js';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';

const router = Router();

const publicQrLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many QR lookup requests. Please try again later.' },
});

const adminQrLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many admin QR requests. Please try again later.' },
});

// Public QR endpoint (strictly random verification token only — no private data)
router.get('/public/:token', publicQrLimiter, handleGetPublicQrDetails);

// Admin QR endpoints (require valid Admin session)
router.get('/admin/by-object-id/:objectId', adminQrLimiter, protect, authorizeAdmin, handleGetAdminItemByObjectId);
router.get('/admin/:token', adminQrLimiter, protect, authorizeAdmin, handleGetAdminQrDetails);
router.get('/admin/:token/image', adminQrLimiter, protect, authorizeAdmin, handleGetAdminQrImage);

export default router;
