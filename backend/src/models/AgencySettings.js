import mongoose from "mongoose";

const { Schema } = mongoose;

// One settings document per agency (CLAUDE.md Module 8): profile, contact, WhatsApp,
// social links, theme, SEO and the location list (cities → societies → phases → blocks).
// Every part of the system reads from here instead of hardcoded values.

const phaseSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    blocks: { type: [String], default: [] },
  },
  { _id: false }
);

const societySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    phases: { type: [phaseSchema], default: [] }, // a society has phases (each with blocks) ...
    blocks: { type: [String], default: [] }, // ... or blocks directly, or neither
  },
  { _id: false }
);

const citySchema = new Schema(
  {
    city: { type: String, required: true, trim: true, maxlength: 60 },
    societies: { type: [societySchema], default: [] },
  },
  { _id: false }
);

const imageSchema = new Schema({ url: { type: String, required: true }, publicId: { type: String, required: true } }, { _id: false });

// Only https links (a "javascript:" link would be dangerous on the website)
const socialSchema = new Schema(
  {
    facebook: { type: String, trim: true, maxlength: 300 },
    instagram: { type: String, trim: true, maxlength: 300 },
    youtube: { type: String, trim: true, maxlength: 300 },
    tiktok: { type: String, trim: true, maxlength: 300 },
    linkedin: { type: String, trim: true, maxlength: 300 },
    x: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const HEX = /^#[0-9a-fA-F]{6}$/;

const agencySettingsSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true, unique: true },

    // Agency profile (Module 8). agencyName is kept in step with Agency.name.
    agencyName: { type: String, trim: true, maxlength: 120 },
    constructionBrandName: { type: String, trim: true, maxlength: 100 }, // e.g. "Niaz Builders" (portfolio "Built by")
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    logo: { type: imageSchema, default: undefined },

    // Contact. Phone numbers are stored normalized (923001234567): ready for tel: and wa.me links.
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, match: /^92\d{9,10}$/ },
    whatsappNumber: { type: String, match: /^92\d{9,10}$/ },
    address: { type: String, trim: true, maxlength: 300 },
    city: { type: String, trim: true, maxlength: 60 },
    socialLinks: { type: socialSchema, default: () => ({}) },

    // Website look and search engines
    theme: {
      primaryColor: { type: String, match: HEX, default: "#0E3B2E" },
      accentColor: { type: String, match: HEX, default: "#C9A45C" },
    },
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 160 },

    // (The reference code prefix lives on Agency.referencePrefix, where the code generator reads it;
    //  the settings API shows and edits it as referenceCodePrefix.)

    locations: { type: [citySchema], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    toJSON: { transform: (doc, ret) => (delete ret.__v, ret) },
  }
);

const AgencySettings = mongoose.model("AgencySettings", agencySettingsSchema);

export default AgencySettings;
