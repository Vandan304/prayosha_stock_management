import Counter from '../models/Counter.js';
import StockMovement from '../models/StockMovement.js';

const nextSequenceId = async (prefix) => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const counter = await Counter.findOneAndUpdate(
      { counterKey: prefix },
      { $inc: { sequence: 1 }, $setOnInsert: { prefix } },
      { new: true, upsert: true }
    );
    const candidate = `${prefix}-${String(counter.sequence).padStart(5, '0')}`;
    const exists = await StockMovement.exists({ movementId: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw new Error(`Unable to allocate unique movement ID for prefix "${prefix}".`);
};

export const recordStockMovement = async ({
  item,
  movementType,
  previousStatus = null,
  newStatus,
  reason = '',
  performedBy,
}) => {
  const movementId = await nextSequenceId('MOV');

  return StockMovement.create({
    movementId,
    item: item._id,
    objectId: item.objectId,
    objectName: item.objectName,
    category: item.categoryNameSnapshot,
    movementType,
    previousStatus,
    newStatus,
    grossWeight: item.grossWeight,
    netWeight: item.netWeight,
    purity: item.purity,
    quantity: 1,
    reason,
    performedBy,
    timestamp: new Date(),
  });
};

export const listStockMovements = async (query = {}) => {
  const { q, movementType, startDate, endDate, page = 1, limit = 20 } = query;
  const filter = {};

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ objectId: regex }, { objectName: regex }, { movementId: regex }];
  }

  if (movementType) {
    filter.movementType = movementType;
  }

  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) filter.timestamp.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.timestamp.$lte = end;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [movements, total] = await Promise.all([
    StockMovement.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('performedBy', 'name email'),
    StockMovement.countDocuments(filter),
  ]);

  return {
    movements,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

export const getMovementsByObjectId = async (objectId) => {
  return StockMovement.find({ objectId: String(objectId).toUpperCase().trim() })
    .sort({ timestamp: -1 })
    .populate('performedBy', 'name email');
};
