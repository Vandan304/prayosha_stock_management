import mongoose from 'mongoose';

const purchaseItemSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
    objectId: { type: String, required: true, uppercase: true, trim: true },
    objectName: { type: String, required: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    categoryName: { type: String, required: true },
    size: { type: String, default: '' },
    grossWeight: { type: Number, required: true },
    netWeight: { type: Number, required: true },
    purity: { type: String, required: true },
    rateUnit: { type: String, enum: ['per_gram', 'per_item'], default: 'per_gram' },
    weightBasis: { type: String, enum: ['net', 'gross'], default: 'net' },
    purchaseRate: { type: Number, required: true, min: 0 },
    makingCharges: { type: Number, default: 0, min: 0 },
    otherCharges: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    itemTotal: { type: Number, required: true, min: 0 },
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
      required: true,
      index: true,
    },
    supplierNameSnapshot: { type: String, required: true },
    supplierCodeSnapshot: { type: String, required: true },
    supplierInvoiceNumber: { type: String, trim: true, default: '' },
    items: { type: [purchaseItemSchema], required: true },
    totalGrossWeight: { type: Number, required: true, default: 0 },
    totalNetWeight: { type: Number, required: true, default: 0 },
    subtotal: { type: Number, required: true, default: 0 },
    gstRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    purchaseDiscount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, default: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, required: true, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partially Paid', 'Paid'],
      default: 'Unpaid',
      index: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Cancelled'],
      default: 'Active',
    },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  {
    timestamps: true,
    collection: 'Purchases',
  }
);

const Purchase = mongoose.model('Purchase', purchaseSchema);

export default Purchase;
