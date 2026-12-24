import { rateLimit } from 'express-rate-limit';
import {
  AUTH_COOKIE_NAME,
  findActiveAdminById,
  sanitizeAdmin,
  verifySessionToken,
} from '../services/authService.js';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
});

export const qrLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many QR lookup requests. Please try again later.',
  },
});

export const protect = async (req, res, next) => {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const decoded = verifySessionToken(token);
    const admin = await findActiveAdminById(decoded.sub);

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Session is invalid or account is inactive.',
      });
    }

    req.admin = sanitizeAdmin(admin);
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session. Please log in again.',
    });
  }
};

export const authorizeAdmin = (req, res, next) => {
  if (!req.admin || req.admin.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin role required.',
    });
  }
  return next();
};
