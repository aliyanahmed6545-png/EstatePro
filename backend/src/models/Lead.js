import mongoose from "mongoose";
import { PROPERTY_TYPES, PURPOSES, AREA_UNIT_NAMES } from "./Property.js";

// ---------- Allowed values (exported so validators and the frontend use the same lists) ----------
export const INQUIRY_TYPES = [
  "property",
  "standalone_plot",
  "project", // Module 9
  "project_unit", // Module 9
  "construction_service", // Module 10
  "general_contact",
  "property_listing_request",
];
export const LEAD_SOURCES = ["website", "whatsapp", "phone", "walk_in", "other"];
export const LEAD_STATUSES = ["new", "contacted", "interested", "visit_scheduled", "converted", "not_interested", "lost"];
// Module 10: construction services a customer can ask for (also used by the portfolio)
export const CONSTRUCTION_SERVICES = [
  "complete_house",
  "grey_structure",
  "finishing",
  "architectural_design",
  "interior_design",
  "renovation",
  "commercial_building",
  "other",
];
export const MAX_REQUEST_IMAGES = 3;
export const MAX_CONSTRUCTION_IMAGES = 5;

const { Schema } = mongoose;

const imageSchema = new Schema({ url: { type: String, required: true }, publicId: { type: String, required: true } }, { _id: false });

// A note written by staff. author is a reference: the name is looked up with populate().
const noteSchema = new Schema({
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  author: { type: Schema.Types.ObjectId, ref: "User" },
  createdAt: { type: Date, default: Date.now },
});

// One row per status change. "Append only": rows are added, never edited,
// so the timeline is a true record of what happened and who did it.
const statusChangeSchema = new Schema(
  {
    from: { type: String, enum: [...LEAD_STATUSES, null], default: null }, // null = lead was created
    to: { type: String, enum: LEAD_STATUSES, required: true },
    by: { type: Schema.Types.ObjectId, ref: "User", default: null }, // null = the website (no login)
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

// "Sell or rent MY property": a member of the public asks the agency to list their property.
// Staff visit, then create the real listing in Module 3/4 and link it (createdListingId).
const listingRequestSchema = new Schema(
  {
    propertyType: { type: String, enum: PROPERTY_TYPES },
    purpose: { type: String, enum: PURPOSES },
    location: {
      city: { type: String, trim: true, maxlength: 60 },
      society: { type: String, trim: true, maxlength: 60 },
      block: { type: String, trim: true, maxlength: 60 },
    },
    size: {
      value: { type: Number, min: 0 },
      unit: { type: String, enum: AREA_UNIT_NAMES },
    },
    expectedPrice: { type: Number, min: 0 },
    description: { type: String, trim: true, maxlength: 3000 },
    images: { type: [imageSchema], default: [], validate: [(a) => a.length <= MAX_REQUEST_IMAGES, `At most ${MAX_REQUEST_IMAGES} photos`] },
  },
  { _id: false }
);

// Module 10: "Build my house" — a construction service inquiry. A NESTED OPTIONAL object: it exists
// only on leads with inquiryType "construction_service"; every other lead simply has no
// constructionDetails. One Lead collection serves all inquiry types, so the status, agent, notes,
// history and repeat-customer logic of Module 6 work for construction inquiries without new code.
const constructionSchema = new Schema(
  {
    requestedService: { type: String, enum: CONSTRUCTION_SERVICES, required: true },
    siteLocation: {
      city: { type: String, trim: true, maxlength: 60 },
      society: { type: String, trim: true, maxlength: 60 },
      block: { type: String, trim: true, maxlength: 60 },
      address: { type: String, trim: true, maxlength: 200 },
    },
    plotSize: {
      value: { type: Number, min: 0 },
      unit: { type: String, enum: AREA_UNIT_NAMES },
    },
    estimatedBudget: { type: Number, min: 0 }, // PKR
    desiredStartDate: { type: Date },
    description: { type: String, trim: true, maxlength: 3000 },
    images: {
      type: [imageSchema],
      default: [],
      validate: [(a) => a.length <= MAX_CONSTRUCTION_IMAGES, `At most ${MAX_CONSTRUCTION_IMAGES} photos`],
    },
  },
  { _id: false }
);

const leadSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },

    // Customer
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 }, // as typed, for display
    phoneNormalized: { type: String, required: true, match: /^92\d{9,10}$/ }, // 923001234567, for matching
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },

    inquiryType: { type: String, enum: INQUIRY_TYPES, required: true },
    source: { type: String, enum: LEAD_SOURCES, required: true },
    message: { type: String, trim: true, maxlength: 3000, default: "" },
    preferredVisitDate: { type: Date, default: null },
    consentGiven: { type: Boolean, default: false }, // website form checkbox

    // What the customer asked about (only one is used, depending on inquiryType)
    propertyId: { type: Schema.Types.ObjectId, ref: "Property", default: null },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null }, // Module 9
    projectUnitId: { type: Schema.Types.ObjectId, ref: "ProjectUnit", default: null }, // Module 9
    // A copy of the listing's code and title at inquiry time: still readable if the listing changes,
    // and lets staff search leads by "EP-1042" without a join
    listingSnapshot: {
      referenceCode: { type: String },
      title: { type: String },
    },

    listingRequestDetails: { type: listingRequestSchema, default: undefined },
    constructionDetails: { type: constructionSchema, default: undefined },
    createdListingId: { type: Schema.Types.ObjectId, ref: "Property", default: null }, // listing made from a request

    // Work on the lead
    assignedAgent: { type: Schema.Types.ObjectId, ref: "User", default: null },
    status: { type: String, enum: LEAD_STATUSES, default: "new" },
    statusHistory: { type: [statusChangeSchema], default: [] },
    notes: { type: [noteSchema], default: [] },

    // true when the same phone already had a lead in this agency when this one arrived
    isRepeat: { type: Boolean, default: false },

    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null }, // null = website
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, toJSON: { transform: (doc, ret) => (delete ret.__v, ret) } }
);

// ---------- Indexes: every one starts with agencyId ----------
leadSchema.index({ agencyId: 1, phoneNormalized: 1, createdAt: -1 }); // repeat customers
leadSchema.index({ agencyId: 1, assignedAgent: 1, status: 1, createdAt: -1 }); // an agent's "My leads"
leadSchema.index({ agencyId: 1, status: 1, createdAt: -1 }); // status filter + counts
leadSchema.index({ agencyId: 1, inquiryType: 1, createdAt: -1 }); // listing requests view
leadSchema.index({ agencyId: 1, propertyId: 1 }); // "does this listing have leads?" (delete rule)
// Construction inquiries page, filtered by service (sparse-like: other leads have no value here)
leadSchema.index({ agencyId: 1, inquiryType: 1, "constructionDetails.requestedService": 1, createdAt: -1 });

const Lead = mongoose.model("Lead", leadSchema);

export default Lead;
