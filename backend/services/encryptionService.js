import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const FORMAT_VERSION = 'v1';
const ENVELOPE_PREFIX = `enc:${FORMAT_VERSION}:`;
const IV_LENGTH = 12; // 96-bit recommended IV for GCM
const AUTH_TAG_LENGTH = 16; // 128-bit authentication tag
const KEY_LENGTH = 32; // 256-bit key

/**
 * Loads the active 256-bit AES key from backend-only environment configuration.
 * No key ID or key reference is ever stored in MongoDB or encrypted envelopes.
 */
const loadActiveKey = () => {
  const raw = process.env.DATA_ENCRYPTION_KEY;
  if (!raw || !raw.trim()) {
    throw new Error('Missing DATA_ENCRYPTION_KEY in backend environment.');
  }
  const buf = Buffer.from(raw.trim(), 'base64');
  if (buf.length !== KEY_LENGTH) {
    throw new Error(`DATA_ENCRYPTION_KEY must decode to exactly ${KEY_LENGTH} bytes.`);
  }
  return buf;
};

const getBlindIndexKey = () => {
  if (process.env.BLIND_INDEX_KEY && process.env.BLIND_INDEX_KEY.trim()) {
    const buf = Buffer.from(process.env.BLIND_INDEX_KEY.trim(), 'base64');
    if (buf.length !== KEY_LENGTH) {
      throw new Error(`BLIND_INDEX_KEY must decode to exactly ${KEY_LENGTH} bytes.`);
    }
    return buf;
  }
  return Buffer.from(
    crypto.hkdfSync('sha256', loadActiveKey(), Buffer.alloc(0), 'prayosha-blind-index-v1', KEY_LENGTH)
  );
};

export const stripEncPrefix = (value) => {
  if (typeof value === 'string' && value.startsWith(ENVELOPE_PREFIX)) {
    return value.slice(ENVELOPE_PREFIX.length);
  }
  return value;
};

const isBase64OfLength = (str, expectedBytes) => {
  if (typeof str !== 'string' || !str || !/^[A-Za-z0-9+/=]+$/.test(str)) return false;
  try {
    return Buffer.from(str, 'base64').length === expectedBytes;
  } catch {
    return false;
  }
};

export const isEncrypted = (value) => {
  if (typeof value !== 'string' || !value) return false;
  if (value.startsWith(ENVELOPE_PREFIX)) return true;
  const parts = value.split(':');
  if (parts.length !== 3) return false;
  return isBase64OfLength(parts[0], IV_LENGTH) && isBase64OfLength(parts[1], AUTH_TAG_LENGTH) && parts[2].length > 0;
};

/**
 * Generates a new cryptographically secure 256-bit key encoded in base64.
 */
export const generateEncryptionKey = () => crypto.randomBytes(KEY_LENGTH).toString('base64');

/**
 * Encrypts a single string/scalar value using AES-256-GCM.
 * Returns a versioned envelope string with NO key ID:
 *   enc:v1:<iv_b64>:<tag_b64>:<ciphertext_b64>
 */
export const encryptField = (value, { aad } = {}) => {
  if (value === null || value === undefined || value === '') return value;
  const plaintext = typeof value === 'string' ? value : String(value);
  if (isEncrypted(plaintext)) return plaintext;

  const key = loadActiveKey();
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  if (aad) {
    cipher.setAAD(Buffer.from(String(aad), 'utf8'));
  }

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
};

/**
 * Decrypts a versioned AES-256-GCM envelope string (no key ID stored).
 * Fails closed: throws on invalid format, wrong key, wrong AAD, or auth tag failure.
 * Never returns plaintext on failure.
 */
export const decryptField = (value, { aad, keyOverride } = {}) => {
  if (value === null || value === undefined || value === '') return value;
  if (typeof value !== 'string' || !isEncrypted(value)) {
    return value;
  }

  const raw = stripEncPrefix(value);
  const parts = raw.split(':');
  // New prefix-free format (NO enc:v1:, NO keyId): ['ivB64', 'tagB64', 'ctB64']
  // Backward-compat read for any older 4-part stripped legacy value: ['kid', 'ivB64', 'tagB64', 'ctB64']
  if (parts.length !== 3 && parts.length !== 4) {
    throw new Error('Invalid encrypted field envelope format.');
  }

  const [ivB64, tagB64, ctB64] =
    parts.length === 3 ? [parts[0], parts[1], parts[2]] : [parts[1], parts[2], parts[3]];
  const key = keyOverride || loadActiveKey();

  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(ctB64, 'base64');

  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error('Invalid IV or authentication tag length.');
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(authTag);
  if (aad) {
    decipher.setAAD(Buffer.from(String(aad), 'utf8'));
  }

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
};

/**
 * Encrypts specified top-level fields on a plain object (returns a new object).
 */
export const encryptDocumentFields = (doc, fields = [], { collection = '', docId = '' } = {}) => {
  if (!doc || typeof doc !== 'object') return doc;
  const out = { ...doc };
  for (const field of fields) {
    if (out[field] !== undefined && out[field] !== null && out[field] !== '') {
      const aad = collection && docId ? `${collection}:${docId}:${field}` : undefined;
      out[field] = encryptField(out[field], { aad });
    }
  }
  return out;
};

/**
 * Decrypts specified top-level fields on a plain object (returns a new object).
 */
export const decryptDocumentFields = (doc, fields = [], { collection = '', docId = '' } = {}) => {
  if (!doc || typeof doc !== 'object') return doc;
  const out = { ...doc };
  for (const field of fields) {
    if (out[field] !== undefined && out[field] !== null && out[field] !== '') {
      const aad = collection && docId ? `${collection}:${docId}:${field}` : undefined;
      out[field] = decryptField(out[field], { aad });
    }
  }
  return out;
};

/**
 * Encrypts any JSON-serializable value (object, array, string, number).
 */
export const encryptSensitiveData = (data, options = {}) => {
  if (data === null || data === undefined) return data;
  return encryptField(JSON.stringify(data), options);
};

/**
 * Decrypts a JSON-serialized encrypted envelope back to its original value.
 */
export const decryptSensitiveData = (value, options = {}) => {
  if (value === null || value === undefined || value === '') return value;
  const raw = decryptField(value, options);
  return JSON.parse(raw);
};

/**
 * Computes a keyed HMAC-SHA256 blind index for exact-match lookups
 * on sensitive low-entropy fields (e.g. normalized mobile numbers).
 */
export const computeBlindIndex = (value, purpose = 'default') => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const normalized = String(value).trim().toLowerCase();
  const key = getBlindIndexKey();
  return crypto
    .createHmac('sha256', key)
    .update(`${purpose}:${normalized}`, 'utf8')
    .digest('hex');
};

/**
 * Re-encrypts an existing encrypted field using the currently active key ID.
 */
export const rotateEncryptedField = (value, options = {}) => {
  if (!isEncrypted(value)) return value;
  const plaintext = decryptField(value, options);
  return encryptField(plaintext, options);
};

/**
 * Type-preserving encryption for strings, numbers, booleans, Dates, arrays, and nested objects.
 * Stores type metadata inside the authenticated AES-256-GCM ciphertext so decrypted values
 * always return with their exact original JavaScript data type.
 */
export const encryptTypedValue = (value, options = {}) => {
  if (value === null || value === undefined) return value;
  if (isEncrypted(value)) return value;

  let payload;
  if (value instanceof Date) {
    payload = { __t: 'date', v: value.toISOString() };
  } else if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Cannot encrypt non-finite number.');
    payload = { __t: 'number', v: value };
  } else if (typeof value === 'boolean') {
    payload = { __t: 'boolean', v: value };
  } else if (typeof value === 'string') {
    payload = { __t: 'string', v: value };
  } else {
    payload = { __t: 'json', v: value };
  }

  return encryptField(JSON.stringify(payload), options);
};

/**
 * Decrypts a value encrypted with encryptTypedValue and restores its original JS data type.
 */
export const decryptTypedValue = (value, options = {}) => {
  if (value === null || value === undefined || value === '') return value;
  if (!isEncrypted(value)) return value;

  const raw = decryptField(value, options);
  const parsed = JSON.parse(raw);

  if (parsed && typeof parsed === 'object' && '__t' in parsed && 'v' in parsed) {
    switch (parsed.__t) {
      case 'date':
        return new Date(parsed.v);
      case 'number':
        return Number(parsed.v);
      case 'boolean':
        return Boolean(parsed.v);
      case 'string':
        return String(parsed.v);
      case 'json':
        return parsed.v;
      default:
        return parsed.v;
    }
  }
  return parsed;
};

