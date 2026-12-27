import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';

const jewellerSchema = new mongoose.Schema(
  {
    jewellerName: {
      type: String,
      required: [true, 'Jeweller name is required'],
      trim: true,
      maxlength: 150,
      index: true,
    },
    ownerName: {
      type: String,
      required: [true, 'Owner name is required'],
      trim: true,
      maxlength: 120,
    },
    mobile: {
      type: String,
      required: [true, 'Owner mobile number is required'],
      trim: true,
      maxlength: 20,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: 80,
      index: true,
    },
    allowedCategories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
      },
    ],
    allowedTouches: {
      type: [Number],
      default: [],
    },
    defaultTouch: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
      index: true,
    },
    openingFineBalance: {
      type: Number,
      default: 0,
      immutable: true,
    },
    currentFineBalance: {
      type: Number,
      default: 0,
    },
    creditFineBalance: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
    },
  },
  {
    timestamps: true,
    collection: 'Jewellers',
  }
);

applyFieldEncryption(jewellerSchema, {
  collection: 'Jewellers',
  fields: ['mobile', 'notes'],
});

const Jeweller = mongoose.model('Jeweller', jewellerSchema);

export default Jeweller;
