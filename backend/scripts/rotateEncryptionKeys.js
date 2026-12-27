import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Jeweller from '../models/Jeweller.js';
import GoldBalanceTransaction from '../models/GoldBalanceTransaction.js';
import Bill from '../models/Bill.js';
import { decryptField, encryptField, isEncrypted } from '../services/encryptionService.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');

const rotateCollection = async ({ name, model, fields, oldKey }) => {
  const docs = await model.find({}).lean();
  let scanned = 0;
  let rotated = 0;
  let errors = 0;

  for (const doc of docs) {
    scanned += 1;
    const setUpdate = {};

    for (const field of fields) {
      const val = doc[field];
      if (!isEncrypted(val)) continue;

      try {
        const aad = `${name}:${String(doc._id)}:${field}`;
        const plaintext = decryptField(val, { aad, keyOverride: oldKey });
        const reEncrypted = encryptField(plaintext, { aad });
        // Verify round-trip with new key
        if (decryptField(reEncrypted, { aad }) !== plaintext) {
          throw new Error('Round-trip verification failed with new key.');
        }
        setUpdate[field] = reEncrypted;
      } catch (err) {
        errors += 1;
        console.error(`[ERROR] ${name} ${doc._id} field=${field}: ${err.message}`);
      }
    }

    if (Object.keys(setUpdate).length > 0) {
      rotated += 1;
      if (APPLY) {
        await model.updateOne({ _id: doc._id }, { $set: setUpdate });
      }
    }
  }

  console.log(
    `[${name}] mode=${APPLY ? 'APPLY' : 'DRY_RUN'} scanned=${scanned} toRotate=${rotated} errors=${errors}`
  );
};

const run = async () => {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required.');
  if (!process.env.OLD_DATA_ENCRYPTION_KEY) {
    throw new Error('OLD_DATA_ENCRYPTION_KEY is required to re-encrypt data.');
  }
  const oldKey = Buffer.from(process.env.OLD_DATA_ENCRYPTION_KEY.trim(), 'base64');
  if (oldKey.length !== 32) {
    throw new Error('OLD_DATA_ENCRYPTION_KEY must decode to exactly 32 bytes.');
  }

  await mongoose.connect(process.env.MONGO_URI);

  await rotateCollection({ name: 'Jewellers', model: Jeweller, fields: ['mobile', 'notes'], oldKey });
  await rotateCollection({
    name: 'GoldBalanceTransactions',
    model: GoldBalanceTransaction,
    fields: ['referenceNote'],
    oldKey,
  });
  await rotateCollection({ name: 'Bills', model: Bill, fields: ['remarks'], oldKey });

  await mongoose.disconnect();
  console.log('Key rotation finished.');
};

run().catch((err) => {
  console.error('Key rotation failed:', err.message);
  process.exit(1);
});
