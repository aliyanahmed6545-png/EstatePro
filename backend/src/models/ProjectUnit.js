import mongoose from "mongoose";
import { AVAILABILITY_STATUSES, PUBLICATION_STATUSES, PURPOSES, AREA_UNIT_NAMES } from "./Property.js";
import { toSqft } from "../utils/area.js";

// Module 9 — one unit inside a project (a shop, flat, office, plot...).
// A SEPARATE collection (not an array inside Project) because:
//   - a project can have hundreds of units, and each unit has its own page, code, status, photos and inquiries
//   - the website filters and pages units (floor, type, price): easy on a collection, hard on an array
//   - changing one unit (e.g. "sold") must not rewrite the whole project document
// The link is projectId (one project → many units). The unit's location is the project's location.

export const UNIT_TYPES = ["shop", "office", "flat", "apartment", "house", "villa", "residential_plot", "commercial_plot", "other"];
export const MAX_UNIT_IMAGES = 10;
export const MIN_FLOOR = -5; // basements
export const MAX_FLOOR = 200; // 0 = ground floor

const { Schema } = mongoose;

const imageSchema = new Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  isCover: { type: Boolean, default: false },
  width: Number,
  height: Number,
});

const projectUnitSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },

    // Shared Listing Rules 2 and 7: from the SAME counter as properties, so "EP-1042" is never ambiguous
    referenceCode: { type: String, required: true, immutable: true },
    slug: { type: String, required: true, immutable: true },

    unitNumber: { type: String, required: [true, "Unit number is required"], trim: true, maxlength: 30 }, // "G-01", "Flat 402"
    unitType: { type: String, enum: UNIT_TYPES, required: true },
    floor: { type: Number, min: MIN_FLOOR, max: MAX_FLOOR, default: null }, // null for plots
    block: { type: String, trim: true, maxlength: 60 }, // block / tower / wing inside the project

    area: {
      type: new Schema({ value: { type: Number, min: 0 }, unit: { type: String, enum: AREA_UNIT_NAMES } }, { _id: false }),
      default: undefined,
    },
    areaSqft: { type: Number, default: null },
    bedrooms: { type: Number, min: 0, max: 50, default: null },
    bathrooms: { type: Number, min: 0, max: 50, default: null },

    price: { type: Number, min: 0, default: null },
    currency: { type: String, enum: ["PKR"], default: "PKR" },
    priceOnRequest: { type: Boolean, default: false },
    isNegotiable: { type: Boolean, default: false },
    installmentAvailable: { type: Boolean, default: false },
    installmentNote: { type: String, trim: true, maxlength: 300 },
    purpose: { type: String, enum: PURPOSES, required: true },

    images: { type: [imageSchema], default: [], validate: [(a) => a.length <= MAX_UNIT_IMAGES, `A unit can have at most ${MAX_UNIT_IMAGES} photos`] },
    description: { type: String, trim: true, maxlength: 5000, default: "" },
    features: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },

    assignedAgent: { type: Schema.Types.ObjectId, ref: "User", default: null }, // optional
    availabilityStatus: { type: String, enum: AVAILABILITY_STATUSES, default: "available" },
    publicationStatus: { type: String, enum: PUBLICATION_STATUSES, default: "draft" },
    publishedAt: { type: Date, default: null },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, toJSON: { transform: (doc, ret) => (delete ret.__v, ret) } }
);

projectUnitSchema.index({ agencyId: 1, referenceCode: 1 }, { unique: true });
projectUnitSchema.index({ agencyId: 1, slug: 1 }, { unique: true });
projectUnitSchema.index({ agencyId: 1, projectId: 1, unitNumber: 1 }, { unique: true }); // no two "G-01" in one project
// The units table and the website's unit filters always start with "units of THIS project"
projectUnitSchema.index({ agencyId: 1, projectId: 1, publicationStatus: 1, unitType: 1, floor: 1 });
projectUnitSchema.index({ agencyId: 1, projectId: 1, availabilityStatus: 1 }); // counts per project
projectUnitSchema.index({ agencyId: 1, assignedAgent: 1 }); // an agent's "My units"

projectUnitSchema.pre("validate", function () {
  this.areaSqft = this.area?.value && this.area?.unit ? toSqft(this.area) : null;
  if (this.priceOnRequest) this.price = null;
  if (!this.installmentAvailable) this.installmentNote = undefined;
  if (this.images.length > 0) {
    const coverIndex = this.images.findIndex((img) => img.isCover);
    this.images.forEach((img, i) => {
      img.isCover = i === (coverIndex === -1 ? 0 : coverIndex);
    });
  }
});

// What is missing before the unit may be published (the project must be published too: checked in the controller)
projectUnitSchema.methods.publishProblems = function () {
  const problems = [];
  if (!this.priceOnRequest && !(this.price > 0)) problems.push('Enter a price or tick "Price on request"');
  if (!this.area?.value) problems.push("Enter the size");
  return problems;
};

const ProjectUnit = mongoose.model("ProjectUnit", projectUnitSchema);
export default ProjectUnit;
