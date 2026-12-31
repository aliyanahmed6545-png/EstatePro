import mongoose from "mongoose";
import { PUBLICATION_STATUSES, AREA_UNIT_NAMES } from "./Property.js";
import { CONSTRUCTION_SERVICES } from "./Lead.js";

// Module 10 — showcase of COMPLETED construction work ("we built this house").
// Showcase only: no progress tracking, contractors, materials, labour or payments (Phase 1 scope).
// A small collection of its own: these are not inquiries (Lead) and not things for sale (Property),
// they have their own fields (builtBy, completionYear, before/after photos) and their own public page.

export const MAX_PORTFOLIO_IMAGES = 20;
export const IMAGE_LABELS = ["before", "after", "other"];

const { Schema } = mongoose;

const imageSchema = new Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  isCover: { type: Boolean, default: false },
  label: { type: String, enum: IMAGE_LABELS, default: "other" }, // before / after the work
  width: Number,
  height: Number,
});

const portfolioSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },
    title: { type: String, required: [true, "Title is required"], trim: true, minlength: 3, maxlength: 120 },
    slug: { type: String, required: true, immutable: true }, // unique within the agency (index below)
    serviceType: { type: String, enum: CONSTRUCTION_SERVICES, required: true },
    // Who did the work: the agency's own construction arm by default ("Niaz Builders"), or a partner
    builtBy: { type: String, required: true, trim: true, maxlength: 100 },
    // Free text, not the agency's listing location list: finished work can be anywhere
    location: {
      city: { type: String, trim: true, maxlength: 60 },
      society: { type: String, trim: true, maxlength: 60 },
      block: { type: String, trim: true, maxlength: 60 },
    },
    completionYear: { type: Number, min: 1950, max: 2100, default: null },
    plotSize: {
      value: { type: Number, min: 0 },
      unit: { type: String, enum: AREA_UNIT_NAMES },
    },
    description: { type: String, trim: true, maxlength: 5000, default: "" },
    images: {
      type: [imageSchema],
      default: [],
      validate: [(a) => a.length <= MAX_PORTFOLIO_IMAGES, `At most ${MAX_PORTFOLIO_IMAGES} photos`],
    },
    isFeatured: { type: Boolean, default: false },
    publicationStatus: { type: String, enum: PUBLICATION_STATUSES, default: "draft" },
    publishedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, toJSON: { transform: (doc, ret) => (delete ret.__v, ret) } }
);

portfolioSchema.index({ agencyId: 1, slug: 1 }, { unique: true }); // public URL /construction/portfolio/<slug>
portfolioSchema.index({ agencyId: 1, publicationStatus: 1, serviceType: 1, isFeatured: -1, completionYear: -1 }); // website list + filter

// Exactly one cover photo (the first, if none chosen)
portfolioSchema.pre("validate", function () {
  if (this.images.length > 0) {
    const coverIndex = this.images.findIndex((img) => img.isCover);
    this.images.forEach((img, i) => {
      img.isCover = i === (coverIndex === -1 ? 0 : coverIndex);
    });
  }
});

portfolioSchema.methods.publishProblems = function () {
  const problems = [];
  if (this.images.length === 0) problems.push("Add at least one photo");
  if (!this.description || this.description.length < 20) problems.push("Write a description (at least 20 characters)");
  return problems;
};

const ConstructionPortfolio = mongoose.model("ConstructionPortfolio", portfolioSchema);
export default ConstructionPortfolio;
