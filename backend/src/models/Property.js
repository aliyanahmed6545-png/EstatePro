import mongoose from "mongoose";
import { AREA_UNITS, toSqft } from "../utils/area.js";

// ---------- Allowed values (exported so validators and the frontend use the same lists) ----------
// Buildings (Module 3) and standalone plots (Module 4) share ONE collection.
// The plot type names match the ProjectUnit unit types of Module 9.
export const BUILDING_TYPES = ["house", "house_portion", "apartment", "flat", "shop", "office", "commercial", "other"];
export const PLOT_TYPES = ["residential_plot", "commercial_plot"];
export const PROPERTY_TYPES = [...BUILDING_TYPES, ...PLOT_TYPES];
export const isPlotType = (type) => PLOT_TYPES.includes(type);

export const PLOT_CATEGORIES = ["residential", "commercial"];
export const POSSESSION_VALUES = ["available", "not_available"];
export const DEVELOPMENT_STATUSES = ["developed", "under_development"];
export const PURPOSES = ["sale", "rent"];
export const AVAILABILITY_STATUSES = ["available", "reserved", "sold", "rented", "unavailable"];
export const PUBLICATION_STATUSES = ["draft", "published", "archived"];
export const AREA_UNIT_NAMES = Object.keys(AREA_UNITS); // marla, kanal, sqft, sqyd
export const MAX_IMAGES = 15;

const { Schema } = mongoose;

// Shared Listing Rule 1: one structured location object (values come from the agency's list)
const locationSchema = new Schema(
  {
    city: { type: String, required: [true, "City is required"], trim: true },
    society: { type: String, required: [true, "Society is required"], trim: true },
    phase: { type: String, trim: true },
    block: { type: String, trim: true },
    address: { type: String, trim: true, maxlength: 200 }, // street, house or shop details
    mapUrl: { type: String, trim: true, maxlength: 500 }, // Google Maps link
  },
  { _id: false }
);

const areaSchema = new Schema(
  {
    value: { type: Number, min: 0 },
    unit: { type: String, enum: AREA_UNIT_NAMES },
  },
  { _id: false }
);

// Each photo keeps its own _id so the API can address it: DELETE /images/:imageId
const imageSchema = new Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true }, // Cloudinary id, needed to delete the file there
  isCover: { type: Boolean, default: false },
  width: Number,
  height: Number,
});

// Shared Listing Rule 3: PRIVATE owner/seller details. Only the Admin and the assigned Agent may see them.
const ownerDetailsSchema = new Schema(
  {
    name: { type: String, trim: true, maxlength: 100 },
    phone: { type: String, trim: true, match: [/^92\d{9,10}$/, "Phone must be in the format 923001234567"] },
    demandPrice: { type: Number, min: 0 },
    notes: { type: String, trim: true, maxlength: 2000 },
  },
  { _id: false }
);

// Module 4: only for plot types (a conditional subdocument — see the pre("validate") rules below)
const plotDetailsSchema = new Schema(
  {
    plotCategory: { type: String, enum: PLOT_CATEGORIES }, // set by the server from propertyType
    plotNumber: { type: String, trim: true, maxlength: 30 },
    streetNumber: { type: String, trim: true, maxlength: 30 },
    isCorner: { type: Boolean, default: false },
    isParkFacing: { type: Boolean, default: false },
    isMainRoadFacing: { type: Boolean, default: false },
    possession: { type: String, enum: POSSESSION_VALUES, default: "not_available" },
    developmentStatus: { type: String, enum: DEVELOPMENT_STATUSES, default: "under_development" },
  },
  { _id: false }
);

const propertySchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },

    // Shared Listing Rules 2 and 7: set by the server, unique within the agency, never changed
    referenceCode: { type: String, required: true, immutable: true },
    slug: { type: String, required: true, immutable: true },

    // Basic
    title: { type: String, required: [true, "Title is required"], trim: true, minlength: 5, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 5000, default: "" },
    propertyType: { type: String, enum: PROPERTY_TYPES, required: true },
    purpose: { type: String, enum: PURPOSES, required: true },

    location: { type: locationSchema, required: true },

    // Shared Listing Rule 4: price in PKR (for rent: per month)
    price: { type: Number, min: 0, default: null },
    priceOnRequest: { type: Boolean, default: false },
    isNegotiable: { type: Boolean, default: false },

    // Size as entered (e.g. 5 marla) + the same size in sq ft, calculated by the server
    area: { type: areaSchema, default: undefined },
    areaSqft: { type: Number, default: null },

    // Details
    bedrooms: { type: Number, min: 0, max: 50, default: null },
    bathrooms: { type: Number, min: 0, max: 50, default: null },
    floors: { type: Number, min: 0, max: 100, default: null },
    furnished: { type: Boolean, default: false },
    features: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },

    images: {
      type: [imageSchema],
      default: [],
      validate: [(images) => images.length <= MAX_IMAGES, `A property can have at most ${MAX_IMAGES} photos`],
    },

    // select: false → never loaded unless a query explicitly asks for "+ownerDetails"
    ownerDetails: { type: ownerDetailsSchema, default: undefined, select: false },

    assignedAgent: { type: Schema.Types.ObjectId, ref: "User", default: null },

    availabilityStatus: { type: String, enum: AVAILABILITY_STATUSES, default: "available" },

    // Shared Listing Rules 5 and 6
    publicationStatus: { type: String, enum: PUBLICATION_STATUSES, default: "draft" },
    isFeatured: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null }, // first time it was published (also: "was it ever public?")

    // Module 4: standalone plots (same collection, no Plot collection). Empty for buildings.
    plotDetails: { type: plotDetailsSchema, default: undefined },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    toJSON: { transform: (doc, ret) => (delete ret.__v, ret) },
  }
);

// ---------- Indexes: every one starts with agencyId, because every query filters by agency ----------
propertySchema.index({ agencyId: 1, referenceCode: 1 }, { unique: true }); // search "EP-1042"
propertySchema.index({ agencyId: 1, slug: 1 }, { unique: true }); // public detail URL
propertySchema.index({ agencyId: 1, publicationStatus: 1, isFeatured: 1, createdAt: -1 }); // public lists, homepage
propertySchema.index({ agencyId: 1, assignedAgent: 1, createdAt: -1 }); // an agent's "My properties"
propertySchema.index({ agencyId: 1, "location.city": 1, "location.society": 1, purpose: 1, propertyType: 1 }); // filters
propertySchema.index({ agencyId: 1, price: 1 }); // price range + sorting
// Module 4: the most used plot searches — "published residential plots in Taxila Gardens, 5–10 marla"
// (Equality fields first, the range field areaSqft last: that order lets MongoDB use the whole index.)
propertySchema.index({ agencyId: 1, propertyType: 1, publicationStatus: 1, "location.society": 1, areaSqft: 1 });
propertySchema.index({ agencyId: 1, propertyType: 1, publicationStatus: 1, price: 1 }); // plot price range/sort

// ---------- Automatic values, kept correct on every save ----------
propertySchema.pre("validate", function () {
  // Size in sq ft for filtering/sorting across units
  this.areaSqft = this.area?.value && this.area?.unit ? toSqft(this.area) : null;

  // "Price on request" means no number is shown or stored
  if (this.priceOnRequest) this.price = null;

  // Module 4 — conditional validation: plotDetails is REQUIRED for plots and NOT ALLOWED for buildings.
  // It runs on the final document, so it also catches a PATCH that changes the type.
  if (isPlotType(this.propertyType)) {
    if (!this.plotDetails) {
      this.invalidate("plotDetails", "Plot details are required for a plot");
    } else {
      this.plotDetails.plotCategory = this.propertyType === "commercial_plot" ? "commercial" : "residential";
    }
    for (const field of ["bedrooms", "bathrooms", "floors"]) {
      if (this[field] != null) this.invalidate(field, `A plot has no ${field}`);
    }
    if (this.furnished) this.invalidate("furnished", "A plot can't be furnished");
  } else if (this.plotDetails) {
    this.invalidate("plotDetails", "Plot details are only for plot types (residential or commercial plot)");
  }

  // Exactly one cover photo when there are photos
  if (this.images.length > 0) {
    const coverIndex = this.images.findIndex((img) => img.isCover);
    this.images.forEach((img, i) => {
      img.isCover = i === (coverIndex === -1 ? 0 : coverIndex);
    });
  }
});

// What is still missing before this listing may be published (decision 5). [] = ready.
propertySchema.methods.publishProblems = function () {
  const problems = [];
  if (this.images.length === 0) problems.push("Add at least one photo");
  if (!this.priceOnRequest && !(this.price > 0)) problems.push('Enter a price or tick "Price on request"');
  if (!this.location?.city || !this.location?.society) problems.push("Choose the city and society");
  if (!this.area?.value) problems.push("Enter the size");
  return problems;
};

const Property = mongoose.model("Property", propertySchema);

export default Property;
