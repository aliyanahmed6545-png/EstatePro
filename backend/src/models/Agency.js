import mongoose from "mongoose";

// The agency itself. Every agency-owned record (users, properties, leads...) stores
// its _id as `agencyId`. Phase 1 has one agency per deployment, found by AGENCY_SLUG.
const agencySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Agency name is required"],
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: [true, "Agency slug is required"],
      unique: true, // one agency per slug across the whole system
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug may contain only lowercase letters, numbers and hyphens"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Start of every listing reference code, e.g. "EP" → EP-1042. Editable in Settings (Module 8).
    referencePrefix: {
      type: String,
      default: "EP",
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{2,5}$/, "Reference prefix must be 2 to 5 letters"],
    },
  },
  { timestamps: true } // adds createdAt and updatedAt
);

const Agency = mongoose.model("Agency", agencySchema);

export default Agency;
