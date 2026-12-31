import mongoose from "mongoose";
import { PUBLICATION_STATUSES } from "./Property.js";

// Module 9 — a real estate project (housing society, apartment building, commercial plaza...).
// Its units (shops, flats, plots...) live in their OWN collection (ProjectUnit) and point back
// here with projectId: a one-to-many relationship.

export const PROJECT_TYPES = [
  "housing_society",
  "residential_project",
  "apartment_building",
  "commercial_plaza",
  "shopping_mall",
  "villas",
  "residential_community",
  "other",
];
export const PROJECT_STATUSES = ["upcoming", "under_construction", "completed", "on_hold", "cancelled"];
export const MAX_PROJECT_IMAGES = 20;
export const MAX_AMENITIES = 40;

const { Schema } = mongoose;

// Same structured location as Property (Shared Listing Rule 1). Units take their location from here.
const locationSchema = new Schema(
  {
    city: { type: String, required: [true, "City is required"], trim: true },
    society: { type: String, required: [true, "Society is required"], trim: true },
    phase: { type: String, trim: true },
    block: { type: String, trim: true },
    address: { type: String, trim: true, maxlength: 200 },
    mapUrl: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const imageSchema = new Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  isCover: { type: Boolean, default: false },
  width: Number,
  height: Number,
});

// Embedded (decision in CLAUDE.md): no separate Developer collection in Phase 1.
// A developer is shown only with its project, so one small object inside the project is enough.
const developerSchema = new Schema(
  {
    name: { type: String, trim: true, maxlength: 100 },
    phone: { type: String, trim: true, maxlength: 20 },
    website: { type: String, trim: true, maxlength: 300 },
    about: { type: String, trim: true, maxlength: 2000 },
  },
  { _id: false }
);

const projectSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },
    projectName: { type: String, required: [true, "Project name is required"], trim: true, minlength: 3, maxlength: 120 },
    slug: { type: String, required: true, immutable: true }, // unique within the agency (index below)
    description: { type: String, trim: true, maxlength: 8000, default: "" },
    projectType: { type: String, enum: PROJECT_TYPES, required: true },
    developerDetails: { type: developerSchema, default: undefined },
    location: { type: locationSchema, required: true },
    projectImages: {
      type: [imageSchema],
      default: [],
      validate: [(a) => a.length <= MAX_PROJECT_IMAGES, `A project can have at most ${MAX_PROJECT_IMAGES} photos`],
    },
    amenities: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    numberOfFloors: { type: Number, min: 0, max: 200, default: null },
    // Planned number of units, as the developer announces it ("120 shops and flats").
    // The units actually added are COUNTED from the ProjectUnit collection (see projectService).
    totalUnits: { type: Number, min: 0, max: 100000, default: null },
    startingPrice: { type: Number, min: 0, default: null }, // "from PKR 45 lakh"
    priceOnRequest: { type: Boolean, default: false },
    installmentAvailable: { type: Boolean, default: false },
    installmentNote: { type: String, trim: true, maxlength: 300 },
    expectedCompletionDate: { type: Date, default: null },
    actualCompletionDate: { type: Date, default: null },
    status: { type: String, enum: PROJECT_STATUSES, default: "upcoming" }, // construction status
    publicationStatus: { type: String, enum: PUBLICATION_STATUSES, default: "draft" }, // website status
    publishedAt: { type: Date, default: null },
    isFeatured: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, toJSON: { transform: (doc, ret) => (delete ret.__v, ret) } }
);

projectSchema.index({ agencyId: 1, slug: 1 }, { unique: true }); // public URL /projects/<slug>
projectSchema.index({ agencyId: 1, publicationStatus: 1, isFeatured: 1, createdAt: -1 }); // website lists, homepage
projectSchema.index({ agencyId: 1, status: 1, createdAt: -1 }); // dashboard filter
projectSchema.index({ agencyId: 1, "location.city": 1, "location.society": 1 });

projectSchema.pre("validate", function () {
  if (this.priceOnRequest) this.startingPrice = null;
  if (!this.installmentAvailable) this.installmentNote = undefined;
  if (this.projectImages.length > 0) {
    const coverIndex = this.projectImages.findIndex((img) => img.isCover);
    this.projectImages.forEach((img, i) => {
      img.isCover = i === (coverIndex === -1 ? 0 : coverIndex);
    });
  }
});

// What is still missing before the project may be published. [] = ready.
// A completed project may be published with NO units (shown as a past project).
projectSchema.methods.publishProblems = function () {
  const problems = [];
  if (this.projectImages.length === 0) problems.push("Add at least one photo");
  if (!this.description || this.description.length < 20) problems.push("Write a description (at least 20 characters)");
  if (!this.location?.city || !this.location?.society) problems.push("Choose the city and society");
  return problems;
};

const Project = mongoose.model("Project", projectSchema);
export default Project;
