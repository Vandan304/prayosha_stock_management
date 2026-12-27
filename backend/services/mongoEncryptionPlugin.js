import {
  decryptTypedValue,
  encryptTypedValue,
  isEncrypted,
} from './encryptionService.js';

/**
 * Mongoose plugin for transparent AES-256-GCM field-level encryption & decryption.
 * - Binds AAD to "<collection>:<docId>:<field>"
 * - Preserves original JS data types on decryption (string, number, boolean, Date, object, array)
 * - Fails closed if decryption fails (never silently returns ciphertext)
 */
export const applyFieldEncryption = (schema, { collection, fields = [] }) => {
  const decryptDoc = (doc) => {
    if (!doc) return;
    const docId = String(doc._id || '');
    for (const field of fields) {
      const val = doc[field];
      if (isEncrypted(val)) {
        const aad = docId ? `${collection}:${docId}:${field}` : undefined;
        doc[field] = decryptTypedValue(val, { aad });
      }
    }
  };

  schema.pre('save', function encryptBeforeSave(next) {
    try {
      const docId = String(this._id || '');
      for (const field of fields) {
        const val = this.get(field);
        if (val !== null && val !== undefined && val !== '' && !isEncrypted(val)) {
          const aad = docId ? `${collection}:${docId}:${field}` : undefined;
          this.set(field, encryptTypedValue(val, { aad }));
        }
      }
      return next();
    } catch (err) {
      return next(err);
    }
  });

  schema.post('save', function decryptAfterSave(doc) {
    decryptDoc(doc);
  });

  schema.post('init', function decryptOnInit(doc) {
    decryptDoc(doc);
  });

  schema.post('find', function decryptOnFind(docs) {
    if (Array.isArray(docs)) {
      for (const doc of docs) decryptDoc(doc);
    }
  });

  schema.post('findOne', function decryptOnFindOne(doc) {
    decryptDoc(doc);
  });
};
