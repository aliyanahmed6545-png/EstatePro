import mongoose from "mongoose";
import { PUBLICATION_STATUSES } from "./Property.js";

// Module 8 — what happy customers say. Shown on the website when published, in displayOrder.
const { Schema } = mongoose;

const testimonialSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },
    customerName: { type: String, required: [true, "Customer name is required"], trim: true, minlength: 2, maxlength: 100 },
    locationNote: { type: String, trim: true, maxlength: 120 }, // "Bought a 10 Marla plot in DHA Phase 2"
    text: { type: String, required: [true, "Write what the customer said"], trim: true, minlength: 10, maxlength: 1000 },
    rating: { type: Number, min: 1, max: 5, default: null }, // optional stars
    photo: { type: new Schema({ url: String, publicId: String }, { _id: false }), default: undefined },
    publicationStatus: { type: String, enum: PUBLICATION_STATUSES, default: "draft" },
    displayOrder: { type: Number, min: 0, max: 9999, default: 100 }, // smaller = shown first
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, toJSON: { transform: (doc, ret) => (delete ret.__v, ret) } }
);

testimonialSchema.index({ agencyId: 1, publicationStatus: 1, displayOrder: 1, createdAt: -1 });

const Testimonial = mongoose.model("Testimonial", testimonialSchema);
export default Testimonial;
