import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';

const goldBalanceTransactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    jeweller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Jeweller',
      required: true,
      index: true,
    },
    transactionDate: {
      type: String,
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: ['Opening', 'Bill', 'Independent'],
      required: true,
      index: true,
    },
    bill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bill',
      default: null,
      index: true,
    },
    billNumber: {
      type: String,
      default: '',
      trim: true,
    },
    entryType: {
      type: String,
      enum: ['BILL_FINE', 'RECEIPT', 'OPENING', 'OPENING_ADJUSTMENT', 'OPENING_BALANCE_ADJUSTMENT'],
      required: true,
      index: true,
    },
    selectionType: {
      type: String,
      enum: ['None', 'Fine', 'Rate Cut', 'Both'],
      default: 'None',
      index: true,
    },
    fineAdded: { type: Number, default: 0, min: 0 },
    fineWeight: { type: Number, default: 0, min: 0 },
    todaysRate: { type: Number, default: 0, min: 0 },
    rateCutAmount: { type: Number, default: 0, min: 0 },
    rateCutWeight: { type: Number, default: 0, min: 0 },
    totalReceivedFine: { type: Number, default: 0, min: 0 },
    fineUsed: { type: Number, default: 0, min: 0 },
    creditFineGenerated: { type: Number, default: 0, min: 0 },
    previousCreditFine: { type: Number, default: 0, min: 0 },
    updatedCreditFine: { type: Number, default: 0, min: 0 },
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    previousOpeningFine: { type: Number, default: null },
    newOpeningFine: { type: Number, default: null },
    adjustmentAmount: { type: Number, default: null },
    referenceNote: { type: String, trim: true, default: '', maxlength: 500 },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'GoldBalanceTransactions',
  }
);

// Prevent duplicate bill-linked ledger entries of the same entryType
goldBalanceTransactionSchema.index(
  { bill: 1, entryType: 1 },
  {
    unique: true,
    partialFilterExpression: { bill: { $type: 'objectId' } },
  }
);

goldBalanceTransactionSchema.index({ jeweller: 1, transactionDate: 1, createdAt: 1 });

applyFieldEncryption(goldBalanceTransactionSchema, {
  collection: 'GoldBalanceTransactions',
  fields: ['referenceNote'],
});

const GoldBalanceTransaction = mongoose.model(
  'GoldBalanceTransaction',
  goldBalanceTransactionSchema
);

export default GoldBalanceTransaction;
