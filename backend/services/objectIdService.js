import Counter from '../models/Counter.js';
import Item from '../models/Item.js';
import DeletedItem from '../models/DeletedItem.js';

const MAX_RETRIES = 25;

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

      // Verify candidate ID does not exist in active Items OR permanently DeletedItems
      const itemQuery = Item.exists({ objectId: candidateId });
      const deletedQuery = DeletedItem.exists({ objectId: candidateId });
      if (session) {
        itemQuery.session(session);
        deletedQuery.session(session);
      }
      const [existsInItems, existsInDeleted] = await Promise.all([
        itemQuery,
        deletedQuery,
      ]);

      if (!existsInItems && !existsInDeleted) {
        return candidateId;
      }
      // If already used (active or deleted), loop increments counter without reusing IDs
    } catch (error) {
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
