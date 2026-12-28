import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';
import { isEncrypted } from '../services/encryptionService.js';

export const PROTECTED_JEWELLERY_TYPES = [
  'Plain Gold',
  'Plain Casting',
  'Diamond Casting',
];

export const normalizeTypeName = (value) =>
  String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const jewelleryTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Jewellery type name is required'],
      trim: true,
      maxlength: [100, 'Jewellery type name cannot exceed 100 characters'],
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isProtected: {
      type: Boolean,
      default: false,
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

let defaultsEnsured = false;

export const ensureDefaultJewelleryTypes = async () => {
  if (defaultsEnsured) return;
  for (const name of PROTECTED_JEWELLERY_TYPES) {
    const normalizedName = normalizeTypeName(name);
    const existing = await JewelleryType.findOne({ normalizedName });
    if (!existing) {
      await JewelleryType.create({
        name,
        normalizedName,
        isActive: true,
        isProtected: true,
      });
    } else {
      const needsRepair =
        !existing.isProtected ||
        !existing.isActive ||
        isEncrypted(existing.name) ||
        normalizeTypeName(existing.name) !== normalizedName;
      if (needsRepair) {
        existing.name = name;
        existing.normalizedName = normalizedName;
        existing.isProtected = true;
        existing.isActive = true;
        await existing.save();
      }
    }
  }
  defaultsEnsured = true;
};

const JewelleryType = mongoose.model('JewelleryType', jewelleryTypeSchema);

export default JewelleryType;
