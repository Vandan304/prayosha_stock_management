import mongoose from 'mongoose';

const deletedItemSchema = new mongoose.Schema(
  {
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
      index: true,
    },
    categoryPrefix: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    size: {
      type: String,
      default: '',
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
    previousStatus: {
      type: String,
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      default: 'Permanently deleted by admin',
      maxlength: 500,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    deletedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: 'DeletedItems',
  }
);

const DeletedItem = mongoose.model('DeletedItem', deletedItemSchema);

export default DeletedItem;
