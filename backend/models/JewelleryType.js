import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';

export const normalizeJewelleryTypeName = (name) =>
  String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const jewelleryTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Jewellery Type name is required'],
      trim: true,
      maxlength: [100, 'Jewellery Type name cannot exceed 100 characters'],
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'JewelleryTypes',
  }
);

applyFieldEncryption(jewelleryTypeSchema, {
  collection: 'JewelleryTypes',
  fields: ['name'],
});

const JewelleryType = mongoose.model('JewelleryType', jewelleryTypeSchema);

export default JewelleryType;
