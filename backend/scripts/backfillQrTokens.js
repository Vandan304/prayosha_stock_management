import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import Item from '../models/Item.js';
import { generateUniqueQrToken } from '../services/qrService.js';

dotenv.config();

const backfillQrTokens = async () => {
  try {
    await connectDB();

    const itemsWithoutToken = await Item.find({
      $or: [{ qrToken: null }, { qrToken: '' }, { qrToken: { $exists: false } }],
    });

    let updated = 0;
    for (const item of itemsWithoutToken) {
      item.qrToken = await generateUniqueQrToken();
      await item.save();
      updated += 1;
    }

    console.log(`QR token backfill complete. Updated ${updated} item(s).`);
  } catch (error) {
    console.error(`QR token backfill failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

backfillQrTokens();
