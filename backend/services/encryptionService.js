import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const FORMAT_VERSION = 'v1';
const ENVELOPE_PREFIX = `enc:${FORMAT_VERSION}:`;
const IV_LENGTH = 12; // 96-bit recommended IV for GCM
const AUTH_TAG_LENGTH = 16; // 128-bit authentication tag
const KEY_LENGTH = 32; // 256-bit key

/**
 * Loads the active key ID and keyring from backend-only environment variables.
 * Never hardcode keys or fall back to weak passwords.
 *
 * Supported env vars:
 *   - DATA_ENCRYPTION_KEY_ID: active key version identifier (default: "v1")
 *   - DATA_ENCRYPTION_KEY: base64-encoded 32-byte key (single-key mode / active key)
 *   - DATA_ENCRYPTION_KEYS: optional JSON map of { "<kid>": "<base64-32-byte-key>" }
 *   - BLIND_INDEX_KEY: optional base64-encoded 32-byte key for HMAC-SHA256 blind indexes
 */
const loadKeyring = () => {
  const activeKid = (process.env.DATA_ENCRYPTION_KEY_ID || 'v1').trim();
  const keyring = new Map();

  if (process.env.DATA_ENCRYPTION_KEYS) {
    let parsed;
    try {
      parsed = JSON.parse(process.env.DATA_ENCRYPTION_KEYS);
    } catch {
      throw new Error('DATA_ENCRYPTION_KEYS must be valid JSON mapping key IDs to base64 keys.');
    }
    for (const [kid, b64] of Object.entries(parsed)) {
      const buf = Buffer.from(String(b64), 'base64');
      if (buf.length !== KEY_LENGTH) {
        throw new Error(`Encryption key "${kid}" must decode to exactly ${KEY_LENGTH} bytes.`);
      }
      keyring.set(kid, buf);
    }
  }

  if (process.env.DATA_ENCRYPTION_KEY) {
    const buf = Buffer.from(process.env.DATA_ENCRYPTION_KEY.trim(), 'base64');
    if (buf.length !== KEY_LENGTH) {
      throw new Error(`DATA_ENCRYPTION_KEY must decode to exactly ${KEY_LENGTH} bytes.`);
    }
    if (!keyring.has(activeKid)) {
      keyring.set(activeKid, buf);
    }
  }

  if (keyring.size === 0) {
    throw new Error(
      'Missing encryption key configuration. Set DATA_ENCRYPTION_KEY or DATA_ENCRYPTION_KEYS in backend environment.'
    );
  }

  if (!keyring.has(activeKid)) {
    throw new Error(`Active key ID "${activeKid}" not found in encryption keyring.`);
  }

  return { activeKid, keyring };
};

const getBlindIndexKey = () => {
  if (process.env.BLIND_INDEX_KEY) {
    const buf = Buffer.from(process.env.BLIND_INDEX_KEY.trim(), 'base64');
    if (buf.length !== KEY_LENGTH) {
      throw new Error(`BLIND_INDEX_KEY must decode to exactly ${KEY_LENGTH} bytes.`);
    }
    return buf;
  }
  const { activeKid, keyring } = loadKeyring();
  // Domain-separated HKDF derivation if dedicated BLIND_INDEX_KEY is not configured
  return Buffer.from(
    crypto.hkdfSync('sha256', keyring.get(activeKid), Buffer.alloc(0), 'prayosha-blind-index-v1', KEY_LENGTH)
  );
};

export const isEncrypted = (value) =>
  typeof value === 'string' && value.startsWith(ENVELOPE_PREFIX);

/**
 * Generates a new cryptographically secure 256-bit key encoded in base64.
 */
export const generateEncryptionKey = () => crypto.randomBytes(KEY_LENGTH).toString('base64');

/**
 * Encrypts a single string/scalar value using AES-256-GCM.
 * Returns a versioned envelope string: enc:v1:<kid>:<iv_b64>:<tag_b64>:<ciphertext_b64>
 */
export const encryptField = (value, { aad } = {}) => {
  if (value === null || value === undefined || value === '') return value;
  const plaintext = typeof value === 'string' ? value : String(value);
  if (isEncrypted(plaintext)) return plaintext;

  const { activeKid, keyring } = loadKeyring();
  const key = keyring.get(activeKid);
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  if (aad) {
    cipher.setAAD(Buffer.from(String(aad), 'utf8'));
  }

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENVELOPE_PREFIX}${activeKid}:${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
};

/**
 * Decrypts a versioned AES-256-GCM envelope string.
 * Fails closed: throws on invalid format, unknown key ID, wrong AAD, or auth tag failure.
 * Never returns plaintext on failure.
 */
export const decryptField = (value, { aad } = {}) => {
  if (value === null || value === undefined || value === '') return value;
  if (typeof value !== 'string' || !isEncrypted(value)) {
    return value;
  }

  const parts = value.split(':');
  // Expected: ['enc', 'v1', kid, ivB64, tagB64, ctB64]
  if (parts.length !== 6 || parts[0] !== 'enc' || parts[1] !== FORMAT_VERSION) {
    throw new Error('Invalid encrypted field envelope format.');
  }

  const [, , kid, ivB64, tagB64, ctB64] = parts;
  const { keyring } = loadKeyring();
  const key = keyring.get(kid);
  if (!key) {
    throw new Error(`Decryption key "${kid}" is not available in the keyring.`);
  }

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

