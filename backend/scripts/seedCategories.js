import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import Category from '../models/Category.js';

dotenv.config();

export const DEFAULT_CATEGORIES = [
  { name: 'Ladies Chain', prefix: 'LC' },
  { name: 'Gents Chain', prefix: 'GC' },
  { name: 'Dokiya', prefix: 'D' },
  { name: 'Ladies Ring', prefix: 'LR' },
  { name: 'Gents Ring', prefix: 'GR' },
  { name: 'Bali', prefix: 'B' },
  { name: 'Ladies Lucky', prefix: 'LL' },
  { name: 'Gents Lucky', prefix: 'GL' },
  { name: 'Ladies Bracelet', prefix: 'LB' },
  { name: 'Gents Bracelet', prefix: 'GB' },
  { name: 'Necklace', prefix: 'N' },
  { name: 'Mangalsutra', prefix: 'MS' },
  { name: 'Pendal-Butti Set', prefix: 'PBS' },
  { name: 'Ladies Pendal', prefix: 'LP' },
  { name: 'Gents Pendal', prefix: 'GP' },
  { name: 'Bangels', prefix: 'BG' },
  { name: 'Chudi', prefix: 'C' },
  { name: 'Kids Ring', prefix: 'KR' },
  { name: 'Earring', prefix: 'E' },
  { name: 'Mangalsutra Kiddyaser', prefix: 'MSK' },
];

const seedCategories = async () => {
  try {
    await connectDB();

    const operations = DEFAULT_CATEGORIES.map(({ name, prefix }) => ({
      updateOne: {
        filter: { prefix },
        update: {
          $setOnInsert: {
            name,
            prefix,
            description: '',
            isActive: true,
          },
        },
        upsert: true,
      },
    }));

    const result = await Category.bulkWrite(operations, { ordered: false });
    const inserted = result.upsertedCount || 0;
    const existing = DEFAULT_CATEGORIES.length - inserted;
    const total = await Category.countDocuments();

    console.log('Category seed summary:');
    console.log(`- Categories inserted: ${inserted}`);
    console.log(`- Categories already existing: ${existing}`);
    console.log(`- Total category count: ${total}`);
  } catch (error) {
    console.error(`Failed to seed categories: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

seedCategories();
