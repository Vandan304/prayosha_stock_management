import mongoose from 'mongoose';
import { applyFieldEncryption } from '../services/mongoEncryptionPlugin.js';

const billItemSchema = new mongoose.Schema(
  {
    srNo: { type: Number, required: true },
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
    objectId: { type: String, required: true, uppercase: true, trim: true },
    qrToken: { type: String, default: '' },
    itemDescription: { type: String, required: true, trim: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    categoryName: { type: String, default: '' },
    jewelleryType: { type: String, default: '', trim: true },
    pcs: { type: Number, default: 1, min: 1 },
    grossWeight: { type: Number, required: true, min: 0 },
    lessWeight: { type: Number, default: 0, min: 0 },
    netWeight: { type: Number, required: true, min: 0 },
    purity: { type: String, required: true, trim: true },
    basePurityValue: { type: Number, required: true },
    touch: { type: Number, default: 0 },
    wst: { type: Number, default: 0 },
    effectiveValue: { type: Number, required: true },
    fineWeight: { type: Number, required: true },
    amount: { type: Number, default: 0 },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    billDate: { type: String, required: true },
    billTime: { type: String, required: true },
    dueDate: { type: String, default: '' },
    jeweller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Jeweller',
      required: true,
      index: true,
    },
    jewellerSnapshot: {
      jewellerName: { type: String, required: true },
      ownerName: { type: String, required: true },
      mobile: { type: String, required: true },
      city: { type: String, required: true },
    },
    items: {
      type: [billItemSchema],
      default: [],
    },
    totalPcs: { type: Number, default: 0 },
    totalGrossWeight: { type: Number, default: 0 },
    totalLessWeight: { type: Number, default: 0 },
    totalNetWeight: { type: Number, default: 0 },
    totalFine22K: { type: Number, default: 0 },
    totalFine18K: { type: Number, default: 0 },
    totalFineWeight: { type: Number, default: 0 },
    summary22K: {
      itemCount: { type: Number, default: 0 },
      totalPcs: { type: Number, default: 0 },
      totalGrossWeight: { type: Number, default: 0 },
      totalLessWeight: { type: Number, default: 0 },
      totalNetWeight: { type: Number, default: 0 },
      totalFineWeight: { type: Number, default: 0 },
    },
    summary18K: {
      itemCount: { type: Number, default: 0 },
      totalPcs: { type: Number, default: 0 },
      totalGrossWeight: { type: Number, default: 0 },
      totalLessWeight: { type: Number, default: 0 },
      totalNetWeight: { type: Number, default: 0 },
      totalFineWeight: { type: Number, default: 0 },
    },
    totalAmount: { type: Number, default: 0 },
    settlementType: {
      type: String,
      enum: ['', 'Fine', 'Rate Cut', 'Both'],
      default: '',
    },
    fineWeight: { type: Number, default: 0 },
    lastFine: { type: Number, default: 0 },
    goldTotalFine: { type: Number, default: 0 },
    previousCreditFine: { type: Number, default: 0 },
    creditFineUsed: { type: Number, default: 0 },
    receivedFine: { type: Number, default: 0 },
    remainingFine: { type: Number, default: 0 },
    creditFine: { type: Number, default: 0 },
    todaysRate: { type: Number, default: 0 },
    rate: { type: Number, default: 0 },
    rateCutWeight: { type: Number, default: 0 },
    rateCutAmount: { type: Number, default: 0 },
    fineKasar: { type: Number, default: 0 },
    lessKasar: { type: Number, default: 0 },
    hmRoOtherFine: { type: Number, default: 0 },
    subTotal: { type: Number, default: 0 },
    goldBalance: { type: String, default: '' },
    amountBalance: { type: String, default: '' },
    remarks: { type: String, trim: true, default: '', maxlength: 500 },
    salesman: { type: String, trim: true, default: '', maxlength: 100 },
    status: {
      type: String,
      enum: ['Draft', 'Finalized', 'Cancelled'],
      default: 'Draft',
      index: true,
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
  },
  {
    timestamps: true,
    collection: 'Bills',
  }
);

applyFieldEncryption(billSchema, {
  collection: 'Bills',
  fields: ['remarks'],
});

const Bill = mongoose.model('Bill', billSchema);

export default Bill;
