import mongoose from 'mongoose';

const saleSchema = new mongoose.Schema(
  {
    saleId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    objectId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    objectName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    categoryPrefix: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    grossWeight: {
      type: Number,
      required: true,
    },
    netWeight: {
      type: Number,
      required: true,
    },
    purity: {
      type: String,
      required: true,
    },
    saleDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0.01, 'Selling price must be greater than zero'],
    },
    customerName: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    customerMobile: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20,
    },
    invoiceRef: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    isReturned: {
      type: Boolean,
      default: false,
    },
    soldBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'Sales',
  }
);

const Sale = mongoose.model('Sale', saleSchema);

export default Sale;
