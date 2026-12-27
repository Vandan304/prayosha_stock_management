import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Jeweller from '../models/Jeweller.js';
import GoldBalanceTransaction from '../models/GoldBalanceTransaction.js';
import Bill from '../models/Bill.js';
import { isEncrypted, rotateEncryptedField } from '../services/encryptionService.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');
const ACTIVE_KID = (process.env.DATA_ENCRYPTION_KEY_ID || 'v1').trim();

const rotateCollection = async ({ name, model, fields }) => {
  const docs = await model.find({}).lean();
  let scanned = 0;
  let rotated = 0;
  let skippedCurrent = 0;
  let errors = 0;

  for (const doc of docs) {
    scanned += 1;
    const setUpdate = {};

    for (const field of fields) {
      const val = doc[field];
      if (!isEncrypted(val)) continue;
      if (val.startsWith(`enc:v1:${ACTIVE_KID}:`)) {
        skippedCurrent += 1;
        continue;
      }

      try {
        const aad = `${name}:${String(doc._id)}:${field}`;
        setUpdate[field] = rotateEncryptedField(val, { aad });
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
    `[${name}] activeKid=${ACTIVE_KID} mode=${APPLY ? 'APPLY' : 'DRY_RUN'} scanned=${scanned} toRotate=${rotated} alreadyCurrent=${skippedCurrent} errors=${errors}`
  );
};

const run = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required.');
  }
  await mongoose.connect(process.env.MONGO_URI);

  await rotateCollection({ name: 'Jewellers', model: Jeweller, fields: ['mobile', 'notes'] });
  await rotateCollection({
    name: 'GoldBalanceTransactions',
    model: GoldBalanceTransaction,
    fields: ['referenceNote'],
  });
  await rotateCollection({ name: 'Bills', model: Bill, fields: ['remarks'] });

  await mongoose.disconnect();
  console.log('Key rotation finished.');
};

run().catch((err) => {
  console.error('Key rotation failed:', err.message);
  process.exit(1);
});
