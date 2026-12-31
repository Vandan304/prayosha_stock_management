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
      enum: ['OPENING_FINE_GIVEN', 'FINE_GIVEN', 'RATE_CUT_GIVEN', 'BOTH_GIVEN', 'FINE_RECEIVED', 'ADJUSTMENT'],
      required: true,
      index: true,
    },
    paymentMode: {
      type: String,
      enum: ['', 'FINE', 'RATE_CUT', 'BOTH'],
      default: '',
    },
    fineWeight: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    pureFineWeight: {
      type: mongoose.Schema.Types.Mixed,
      default: 0,
    },
    todaysRate: {
      type: mongoose.Schema.Types.Mixed,
      default: 0,
    },
    rateCutAmount: {
      type: mongoose.Schema.Types.Mixed,
      default: 0,
    },
    rateCutWeight: {
      type: mongoose.Schema.Types.Mixed,
      default: 0,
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
    sequence: {
      type: Number,
      default: 0,
      index: true,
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
  fields: ['fineWeight', 'pureFineWeight', 'todaysRate', 'rateCutAmount', 'rateCutWeight', 'notes'],
});

const SupplierGoldTransaction = mongoose.model(
  'SupplierGoldTransaction',
  supplierGoldTransactionSchema
);

export default SupplierGoldTransaction;
