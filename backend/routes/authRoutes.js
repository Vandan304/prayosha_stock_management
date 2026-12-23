import { Router } from 'express';
import { getMe, login, logout } from '../controllers/authController.js';
import {
  authorizeAdmin,
  loginLimiter,
  protect,
} from '../middleware/authMiddleware.js';

const router = Router();

router.post('/login', loginLimiter, login);
router.get('/me', protect, authorizeAdmin, getMe);
router.post('/logout', logout);

export default router;
