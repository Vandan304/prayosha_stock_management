import mongoose from 'mongoose';

const purchaseItemSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
    objectId: { type: String, uppercase: true, trim: true, default: '' },
    objectName: { type: String, trim: true, default: '' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    categoryName: { type: String, default: '' },
    size: { type: String, default: '' },
    grossWeight: { type: Number, required: true, min: 0 },
    netWeight: { type: Number, required: true, min: 0 },
    lessWeight: { type: Number, default: 0, min: 0 },
    wst: { type: Number, default: 0, min: 0 },
    fineWeight: { type: Number, default: 0, min: 0 },
    fineRate: { type: Number, default: null },
    purity: { type: String, default: '' },
    rateUnit: { type: String, enum: ['per_gram', 'per_item'], default: 'per_gram' },
    weightBasis: { type: String, enum: ['net', 'gross'], default: 'net' },
    purchaseRate: { type: Number, default: 0, min: 0 },
    makingCharges: { type: Number, default: 0, min: 0 },
    otherCharges: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    itemTotal: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const purchaseSchema = new mongoose.Schema(
  {
    purchaseNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    purchaseDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
      index: true,
    },
    supplierNameSnapshot: { type: String, default: '' },
    supplierCodeSnapshot: { type: String, default: '' },
    supplierInvoiceNumber: { type: String, trim: true, default: '' },
    grossWeight: { type: Number, default: null },
    netWeight: { type: Number, default: null },
    lessWeight: { type: Number, default: null },
    wst: { type: Number, default: 0, min: 0 },
    fineWeight: { type: Number, default: 0, min: 0 },
    fineRate: { type: Number, default: null },
    items: { type: [purchaseItemSchema], default: [] },
    totalGrossWeight: { type: Number, required: true, default: 0 },
    totalNetWeight: { type: Number, required: true, default: 0 },
    totalLessWeight: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
    gstRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    purchaseDiscount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partially Paid', 'Paid'],
      default: 'Paid',
      index: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Cancelled'],
      default: 'Active',
    },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    sequence: { type: Number, default: 0, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  {
    timestamps: true,
    collection: 'Purchases',
  }
);

const Purchase = mongoose.model('Purchase', purchaseSchema);

export default Purchase;
