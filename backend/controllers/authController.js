import {
  AUTH_COOKIE_NAME,
  authenticateAdmin,
  getClearCookieOptions,
  getCookieOptions,
  revokeSessionToken,
} from '../services/authService.js';

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const { admin, token } = await authenticateAdmin({ email, password });

    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      admin,
    });
  } catch (error) {
    console.error('Login error:', {
      name: error.name,
      message: error.message,
    });
    return next(error);
  }
};

export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    admin: req.admin,
  });
};

export const logout = async (req, res) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  revokeSessionToken(token);

  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());

  return res.status(200).json({
    success: true,
    message: 'Logout successful.',
  });
};
