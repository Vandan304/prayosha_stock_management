import mongoose from 'mongoose';

export const MOVEMENT_TYPES = [
  'Stock Added',
  'Stock Sold',
  'Sales Return',
  'Stock Adjustment',
  'Stock Archived',
  'Stock Restored',
];

const stockMovementSchema = new mongoose.Schema(
  {
    movementId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    objectId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    objectName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    movementType: {
      type: String,
      required: true,
      enum: MOVEMENT_TYPES,
      index: true,
    },
    previousStatus: {
      type: String,
      default: null,
    },
    newStatus: {
      type: String,
      required: true,
    },
    grossWeight: {
      type: Number,
      required: true,
    },
    netWeight: {
      type: Number,
      required: true,
    },
    purity: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      default: 1,
    },
    reason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: 'StockMovements',
  }
);

stockMovementSchema.index({ objectId: 1, timestamp: -1 });

const StockMovement = mongoose.model('StockMovement', stockMovementSchema);

export default StockMovement;
