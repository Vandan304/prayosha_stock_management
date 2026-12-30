import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    supplierCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
      maxlength: 120,
    },
    contactPerson: { type: String, trim: true, default: '', maxlength: 100 },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
      maxlength: 20,
    },
    altMobile: { type: String, trim: true, default: '', maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, default: '' },
    businessName: { type: String, trim: true, default: '', maxlength: 150 },
    gstNumber: { type: String, trim: true, uppercase: true, default: '', maxlength: 20 },
    address: { type: String, trim: true, default: '', maxlength: 300 },
    city: { type: String, trim: true, default: '', maxlength: 80, index: true },
    state: { type: String, trim: true, default: '', maxlength: 80 },
    pincode: { type: String, trim: true, default: '', maxlength: 12 },
    notes: { type: String, trim: true, default: '', maxlength: 500 },
    openingGoldBalance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    collection: 'Suppliers',
  }
);

const Supplier = mongoose.model('Supplier', supplierSchema);

export default Supplier;
