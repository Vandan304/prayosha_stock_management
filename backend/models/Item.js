import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';

export const ALLOWED_PURITIES = ['18K', '19K', '20K', '21K', '22K', '23K'];
export const ALLOWED_JEWELLERY_TYPES = ['Plain Gold', 'Plain Casting', 'Diamond Casting'];
export const ALLOWED_STATUSES = ['Available', 'Sold', 'Archived', 'Under Inspection'];
export const ALLOWED_COMPONENT_STATUSES = ['AVAILABLE', 'SOLD'];

export const isPendalButtiCategory = (categoryName) =>
  /pendal.*butti|pandal.*butti/i.test(String(categoryName || '').trim());

const roundWeight = (value) => {
  if (typeof value !== 'number' || Number.isNaN(value)) return value;
  return Number(value.toFixed(3));
};

const itemSchema = new mongoose.Schema(
  {
    // Identification
    objectId: {
      type: String,
      required: [true, 'Object ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
      immutable: true,
    },
    objectName: {
      type: String,
      required: [true, 'Object name is required'],
      trim: true,
      maxlength: [150, 'Object name cannot exceed 150 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    categoryNameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    categoryPrefixSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    jewelleryType: {
      type: String,
      required: [true, 'Jewellery Type is required'],
    },
    size: {
      type: String,
      trim: true,
      default: '',
      maxlength: [50, 'Size cannot exceed 50 characters'],
    },

    // Weight (grams, 3 decimal places — stored encrypted, decrypted as Number)
    grossWeight: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Gross weight is required'],
      set: roundWeight,
    },
    netWeight: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Net weight is required'],
      set: roundWeight,
    },

    // Optional separate component weights & statuses for Pendal Butti (stored encrypted)
    isPendalButti: {
      type: Boolean,
      default: false,
    },
    pendalGrossWeight: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      set: roundWeight,
    },
    pendalNetWeight: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      set: roundWeight,
    },
    pendalStatus: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    buttiGrossWeight: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      set: roundWeight,
    },
    buttiNetWeight: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      set: roundWeight,
    },
    buttiStatus: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Purity (stored encrypted)
    purity: {
      type: String,
      required: [true, 'Purity is required'],
    },
    is916: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      default: false,
    },

    // Optional price (stored encrypted, decrypted as Number or null)
    rsPrice: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Stock
    status: {
      type: String,
      enum: {
        values: ALLOWED_STATUSES,
        message: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}`,
      },
      default: 'Available',
      index: true,
    },

    // Other
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
    qrToken: {
      type: String,
      unique: true,
      sparse: true,
      immutable: true,
      default: undefined,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'Items',
  }
);

itemSchema.index({ objectName: 'text' });

applyFieldEncryption(itemSchema, {
  collection: 'Items',
  fields: [
    'objectName',
    'categoryNameSnapshot',
    'categoryPrefixSnapshot',
    'jewelleryType',
    'size',
    'grossWeight',
    'netWeight',
    'pendalGrossWeight',
    'pendalNetWeight',
    'pendalStatus',
    'buttiGrossWeight',
    'buttiNetWeight',
    'buttiStatus',
    'purity',
    'is916',
    'rsPrice',
    'notes',
  ],
});

const Item = mongoose.model('Item', itemSchema);

export default Item;
