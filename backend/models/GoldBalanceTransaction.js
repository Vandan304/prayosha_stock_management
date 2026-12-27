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
    fineAdded: { type: mongoose.Schema.Types.Mixed, default: 0 },
    fineWeight: { type: mongoose.Schema.Types.Mixed, default: 0 },
    todaysRate: { type: mongoose.Schema.Types.Mixed, default: 0 },
    rateCutAmount: { type: mongoose.Schema.Types.Mixed, default: 0 },
    rateCutWeight: { type: mongoose.Schema.Types.Mixed, default: 0 },
    totalReceivedFine: { type: mongoose.Schema.Types.Mixed, default: 0 },
    fineUsed: { type: mongoose.Schema.Types.Mixed, default: 0 },
    creditFineGenerated: { type: mongoose.Schema.Types.Mixed, default: 0 },
    previousCreditFine: { type: mongoose.Schema.Types.Mixed, default: 0 },
    updatedCreditFine: { type: mongoose.Schema.Types.Mixed, default: 0 },
    balanceBefore: { type: mongoose.Schema.Types.Mixed, required: true },
    balanceAfter: { type: mongoose.Schema.Types.Mixed, required: true },
    previousOpeningFine: { type: mongoose.Schema.Types.Mixed, default: null },
    newOpeningFine: { type: mongoose.Schema.Types.Mixed, default: null },
    adjustmentAmount: { type: mongoose.Schema.Types.Mixed, default: null },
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
  fields: [
    'billNumber',
    'fineAdded',
    'fineWeight',
    'todaysRate',
    'rateCutAmount',
    'rateCutWeight',
    'totalReceivedFine',
    'fineUsed',
    'creditFineGenerated',
    'previousCreditFine',
    'updatedCreditFine',
    'balanceBefore',
    'balanceAfter',
    'previousOpeningFine',
    'newOpeningFine',
    'adjustmentAmount',
    'referenceNote',
  ],
});

const GoldBalanceTransaction = mongoose.model(
  'GoldBalanceTransaction',
  goldBalanceTransactionSchema
);

export default GoldBalanceTransaction;
