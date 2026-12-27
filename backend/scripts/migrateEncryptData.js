import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Jeweller from '../models/Jeweller.js';
import GoldBalanceTransaction from '../models/GoldBalanceTransaction.js';
import Bill from '../models/Bill.js';
import {
  decryptField,
  encryptField,
  isEncrypted,
  stripEncPrefix,
} from '../services/encryptionService.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');

const migrateCollection = async ({ name, model, fields }) => {
  const docs = await model.find({}).lean();
  let scanned = 0;
  let updated = 0;
  let alreadyEncrypted = 0;
  let errors = 0;

  for (const doc of docs) {
    scanned += 1;
    const setUpdate = {};

    for (const field of fields) {
      const val = doc[field];
      if (typeof val !== 'string' || val === '') continue;

      if (isEncrypted(val)) {
        if (val.startsWith('enc:v1:')) {
          const stripped = stripEncPrefix(val);
          const aad = `${name}:${String(doc._id)}:${field}`;
          // Verify stripped value decrypts identically without regenerating ciphertext
          decryptField(stripped, { aad });
          setUpdate[field] = stripped;
        } else {
          alreadyEncrypted += 1;
        }
        continue;
      }

      try {
        const aad = `${name}:${String(doc._id)}:${field}`;
        const encrypted = encryptField(val, { aad });
        // Round-trip verification before writing
        const roundTrip = decryptField(encrypted, { aad });
        if (roundTrip !== val) {
          throw new Error(`Round-trip verification failed for ${name}.${doc._id}.${field}`);
        }
        setUpdate[field] = encrypted;
      } catch (err) {
        errors += 1;
        console.error(`[ERROR] ${name} ${doc._id} field=${field}: ${err.message}`);
      }
    }

    if (Object.keys(setUpdate).length > 0) {
      updated += 1;
      if (APPLY) {
        await model.updateOne({ _id: doc._id }, { $set: setUpdate });
      }
    }
  }

  console.log(
    `[${name}] mode=${APPLY ? 'APPLY' : 'DRY_RUN'} scanned=${scanned} toUpdate=${updated} alreadyEncrypted=${alreadyEncrypted} errors=${errors}`
  );
};

const run = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required.');
  }
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to MongoDB. Mode: ${APPLY ? 'APPLY (writing changes)' : 'DRY RUN (no writes)'}`);

  await migrateCollection({
    name: 'Jewellers',
    model: Jeweller,
    fields: ['mobile', 'notes'],
  });

  await migrateCollection({
    name: 'GoldBalanceTransactions',
    model: GoldBalanceTransaction,
    fields: ['referenceNote'],
  });

  await migrateCollection({
    name: 'Bills',
    model: Bill,
    fields: ['remarks'],
  });

  await mongoose.disconnect();
  console.log('Migration finished.');
};

run().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
