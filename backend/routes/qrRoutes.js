import { Router } from 'express';
import {
  handleGetAdminItemByObjectId,
  handleGetAdminQrDetails,
  handleGetAdminQrImage,
  handleGetPublicQrDetails,
} from '../controllers/qrController.js';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';

const router = Router();

// Public QR endpoint (strictly Object ID and Object Name only)
router.get('/public/:token', handleGetPublicQrDetails);

// Admin QR endpoints (require valid Admin session)
router.get('/admin/by-object-id/:objectId', protect, authorizeAdmin, handleGetAdminItemByObjectId);
router.get('/admin/:token', protect, authorizeAdmin, handleGetAdminQrDetails);
router.get('/admin/:token/image', protect, authorizeAdmin, handleGetAdminQrImage);

export default router;
