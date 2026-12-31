import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';

const businessFineConfigSchema = new mongoose.Schema(
  {
    configKey: {
      type: String,
      required: true,
      unique: true,
      default: 'BUSINESS_FINE_OPENING',
      immutable: true,
    },
    openingFine: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    isConfigured: {
      type: Boolean,
      required: true,
      default: true,
    },
    configuredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    configuredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'BusinessFineConfig',
  }
);

applyFieldEncryption(businessFineConfigSchema, {
  collection: 'BusinessFineConfig',
  fields: ['openingFine'],
});

const BusinessFineConfig = mongoose.model('BusinessFineConfig', businessFineConfigSchema);

export default BusinessFineConfig;
