import mongoose from 'mongoose';

export const ALLOWED_PURITIES = ['18K', '19K', '20K', '21K', '22K', '23K'];
export const ALLOWED_JEWELLERY_TYPES = ['Plain Gold', 'Plain Casting', 'Diamond Casting'];
export const ALLOWED_STATUSES = ['Available', 'Sold', 'Archived', 'Under Inspection'];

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
      uppercase: true,
      trim: true,
    },
    jewelleryType: {
      type: String,
      enum: {
        values: ALLOWED_JEWELLERY_TYPES,
        message: `Jewellery Type must be one of: ${ALLOWED_JEWELLERY_TYPES.join(', ')}`,
      },
      required: [true, 'Jewellery Type is required'],
      index: true,
    },
    size: {
      type: String,
      trim: true,
      default: '',
      maxlength: [50, 'Size cannot exceed 50 characters'],
    },

    // Weight (grams, 3 decimal places)
    grossWeight: {
      type: Number,
      required: [true, 'Gross weight is required'],
      min: [0.001, 'Gross weight must be greater than zero'],
      set: roundWeight,
    },
    netWeight: {
      type: Number,
      required: [true, 'Net weight is required'],
      min: [0.001, 'Net weight must be greater than zero'],
      set: roundWeight,
    },

    // Purity
    purity: {
      type: String,
      required: [true, 'Purity is required'],
      enum: {
        values: ALLOWED_PURITIES,
        message: `Purity must be one of: ${ALLOWED_PURITIES.join(', ')}`,
      },
    },
    is916: {
      type: Boolean,
      required: true,
      default: false,
    },

    // Optional price
    rsPrice: {
      type: Number,
      default: null,
      min: [0, 'RS Price cannot be negative'],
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

const Item = mongoose.model('Item', itemSchema);

export default Item;
