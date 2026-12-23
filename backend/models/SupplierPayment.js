import mongoose from 'mongoose';

const supplierPaymentSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    purchase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Purchase',
      required: true,
      index: true,
    },
    purchaseNumber: { type: String, required: true, uppercase: true, trim: true },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0.01, 'Payment amount must be greater than zero'],
    },
    paymentDate: { type: Date, required: true, default: Date.now },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Other'],
      default: 'Bank Transfer',
    },
    transactionRef: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '', maxlength: 500 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  {
    timestamps: true,
    collection: 'SupplierPayments',
  }
);

const SupplierPayment = mongoose.model('SupplierPayment', supplierPaymentSchema);

export default SupplierPayment;
