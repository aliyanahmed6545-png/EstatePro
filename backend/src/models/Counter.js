import mongoose from "mongoose";

// A named number sequence per agency, e.g. { agencyId, name: "listing", seq: 42 }.
// MongoDB's atomic $inc guarantees two requests never receive the same number,
// even when two Admins save a listing at exactly the same moment.
const counterSchema = new mongoose.Schema(
  {
    agencyId: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
    name: { type: String, required: true, trim: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: true }
);

counterSchema.index({ agencyId: 1, name: 1 }, { unique: true });

const Counter = mongoose.model("Counter", counterSchema);

export default Counter;
