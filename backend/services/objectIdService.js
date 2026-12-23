import Counter from '../models/Counter.js';
import Item from '../models/Item.js';

const MAX_RETRIES = 10;

const formatObjectId = (prefix, sequenceNumber) => {
  const sequence = String(sequenceNumber).padStart(4, '0');
  return `${prefix}-${sequence}`;
};

export const generateObjectId = async (categoryPrefix, session = null) => {
  const prefix = String(categoryPrefix || '').trim().toUpperCase();
  if (!prefix) {
    throw new Error('Category prefix is required to generate an Object ID.');
  }

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const options = {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      };
      if (session) {
        options.session = session;
      }

      const counter = await Counter.findOneAndUpdate(
        { counterKey: prefix },
        {
          $inc: { sequence: 1 },
          $setOnInsert: { prefix },
        },
        options
      );

      const candidateId = formatObjectId(prefix, counter.sequence);

      // Verify candidate ID does not already exist in Items collection
      const existingQuery = Item.exists({ objectId: candidateId });
      if (session) {
        existingQuery.session(session);
      }
      const exists = await existingQuery;

      if (!exists) {
        return candidateId;
      }
      // If somehow already used, loop increments counter again without reusing IDs
    } catch (error) {
      // Handle concurrent first-time upsert duplicate key conflict on counterKey
      if (error.code === 11000 && attempt < MAX_RETRIES) {
        continue;
      }
      throw error;
    }
  }

  throw new Error(
    `Failed to generate a unique Object ID for prefix "${prefix}" after ${MAX_RETRIES} attempts.`
  );
};

export default generateObjectId;
