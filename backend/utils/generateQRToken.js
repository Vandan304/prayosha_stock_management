import crypto from 'crypto';

/**
 * Generates a cryptographically secure URL-safe random token for QR codes.
 * Never uses MongoDB ObjectIds or item metadata.
 */
export const generateQRToken = () => crypto.randomBytes(24).toString('base64url');

export default generateQRToken;
