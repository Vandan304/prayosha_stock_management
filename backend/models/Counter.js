import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    counterKey: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    prefix: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    sequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: 'Counters',
  }
);

const Counter = mongoose.model('Counter', counterSchema);

export default Counter;
