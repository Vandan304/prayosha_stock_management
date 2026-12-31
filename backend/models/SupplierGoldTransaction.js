import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';

const supplierGoldTransactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
      index: true,
    },
    transactionType: {
      type: String,
      enum: ['OPENING_FINE_GIVEN', 'FINE_GIVEN', 'FINE_RECEIVED', 'ADJUSTMENT'],
      required: true,
      index: true,
    },
    fineWeight: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    transactionDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    notes: {
      type: mongoose.Schema.Types.Mixed,
      default: '',
    },
    purchase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Purchase',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'SupplierGoldTransactions',
  }
);

applyFieldEncryption(supplierGoldTransactionSchema, {
  collection: 'SupplierGoldTransactions',
  fields: ['fineWeight', 'notes'],
});

const SupplierGoldTransaction = mongoose.model(
  'SupplierGoldTransaction',
  supplierGoldTransactionSchema
);

export default SupplierGoldTransaction;
