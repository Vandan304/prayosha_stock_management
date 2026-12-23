import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

export const AUTH_COOKIE_NAME = 'pj_session';
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
const SESSION_DURATION_JWT = '24h';

// Server-side revocation store for logged-out token JTIs (cleared on expiry)
const revokedTokens = new Map();

const getSessionSecret = () => {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error('SESSION_SECRET is not configured in environment variables.');
  }
  return secret;
};

const cleanupRevokedTokens = () => {
  const now = Date.now();
  for (const [jti, expMs] of revokedTokens.entries()) {
    if (expMs <= now) {
      revokedTokens.delete(jti);
    }
  }
};

export const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: SESSION_DURATION_MS,
    path: '/',
  };
};

export const getClearCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
};

export const sanitizeAdmin = (admin) => ({
  id: admin._id.toString(),
  name: admin.name,
  email: admin.email,
  role: admin.role,
});

export const createSessionToken = (admin) => {
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      sub: admin._id.toString(),
      role: admin.role,
      jti,
    },
    getSessionSecret(),
    { expiresIn: SESSION_DURATION_JWT }
  );
};

export const verifySessionToken = (token) => {
  const decoded = jwt.verify(token, getSessionSecret());
  cleanupRevokedTokens();
  if (decoded.jti && revokedTokens.has(decoded.jti)) {
    const error = new Error('Session has been invalidated. Please log in again.');
    error.statusCode = 401;
    throw error;
  }
  return decoded;
};

export const revokeSessionToken = (token) => {
  if (!token) return;
  try {
    const decoded = jwt.verify(token, getSessionSecret());
    if (decoded.jti && decoded.exp) {
      revokedTokens.set(decoded.jti, decoded.exp * 1000);
    }
  } catch {
    // Ignore expired or invalid tokens on logout
  }
  cleanupRevokedTokens();
};

export const authenticateAdmin = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const admin = await Admin.findOne({ email: normalizedEmail }).select('+password');
  if (!admin) {
    const error = new Error('Invalid email or password.');
    error.statusCode = 401;
    throw error;
  }

  const isPasswordValid = await admin.comparePassword(password);
  if (!isPasswordValid) {
    const error = new Error('Invalid email or password.');
    error.statusCode = 401;
    throw error;
  }

  if (!admin.isActive) {
    const error = new Error('Account is inactive. Please contact the administrator.');
    error.statusCode = 403;
    throw error;
  }

  admin.lastLogin = new Date();
  await admin.save();

  const token = createSessionToken(admin);
  return {
    admin: sanitizeAdmin(admin),
    token,
  };
};

export const findActiveAdminById = async (adminId) => {
  const admin = await Admin.findById(adminId);
  if (!admin || !admin.isActive) {
    return null;
  }
  return admin;
};
