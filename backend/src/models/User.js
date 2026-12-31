import mongoose from "mongoose";
import bcrypt from "bcryptjs";

export const USER_ROLES = ["admin", "agent"];
const BCRYPT_ROUNDS = 12; // cost factor: higher = slower to guess, 12 is a common safe choice

// Removes secret and internal fields whenever a user is turned into JSON or a plain object.
// This is a second safety net: passwordHash is already left out of queries by `select: false`.
const hideSecrets = (doc, ret) => {
  delete ret.passwordHash;
  delete ret.__v;
  return ret;
};

const avatarSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true },
    publicId: { type: String, trim: true }, // Cloudinary id, needed to delete the old image later
  },
  { _id: false }
);

export const AGENT_PUBLICATION_STATUSES = ["draft", "published", "archived"];
export const MAX_SPECIALTIES = 10;
export const MAX_AREAS = 20;

// Module 5: extra details that only AGENTS have (their public profile on the website).
// A sub-object, not a new collection: it is always read together with the user, belongs to
// exactly one user, and is small. One collection = one login, one source of truth.
const agentProfileSchema = new mongoose.Schema(
  {
    // URL name for the public page /agents/<slug>; unique inside the agency (index below)
    slug: { type: String, trim: true, lowercase: true, maxlength: 120 },
    designation: { type: String, trim: true, maxlength: 80 }, // e.g. "Senior Property Consultant"
    bio: { type: String, trim: true, maxlength: 1000 },
    specialties: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] }, // e.g. "Plots", "Rentals"
    areasCovered: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] }, // e.g. "Taxila Gardens"
    // Normalized like phone: 923001234567. Falls back to the agency number on the website when empty.
    whatsappNumber: { type: String, trim: true, match: [/^92\d{9,10}$/, "WhatsApp must be in the format 923001234567"] },
    // The agent's own phone/email are PRIVATE unless these are switched on
    showPhone: { type: Boolean, default: false },
    showEmail: { type: Boolean, default: false },
    // Only "published" profiles (of ACTIVE agents) appear on the public website
    publicationStatus: { type: String, enum: AGENT_PUBLICATION_STATUSES, default: "draft" },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Agency",
      required: true, // always set by the server, never taken from the request body
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true, // "Ali@Mail.com" and "ali@mail.com" are the same login
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      // Normalized: country code 92 + number, digits only, e.g. 923001234567
      match: [/^92\d{9,10}$/, "Phone must be in the format 923001234567"],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // never loaded unless a query asks for it with .select("+passwordHash")
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    avatar: {
      type: avatarSchema,
      default: undefined,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    agentProfile: {
      type: agentProfileSchema,
      default: undefined, // admins have no agentProfile at all
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    // Tokens issued before this time are rejected, so a password change logs out other devices
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: hideSecrets },
    toObject: { transform: hideSecrets },
  }
);

// Email is unique inside one agency. This index also speeds up login,
// which always searches by { agencyId, email }.
userSchema.index({ agencyId: 1, email: 1 }, { unique: true });

// Speeds up the Admin user list filtered by role and status
userSchema.index({ agencyId: 1, role: 1, isActive: 1 });

// Module 5: agent slug unique inside an agency. "partial" = only users that HAVE a slug
// (admins have none, and many missing values must not clash).
userSchema.index(
  { agencyId: 1, "agentProfile.slug": 1 },
  { unique: true, partialFilterExpression: { "agentProfile.slug": { $type: "string" } } }
);

// Module 5: public agent list = published profiles of active agents
userSchema.index({ agencyId: 1, role: 1, isActive: 1, "agentProfile.publicationStatus": 1 });

// Every agent gets a profile (with a slug) automatically, even one created on the Users page
userSchema.pre("validate", function () {
  if (this.role !== "agent") return;
  if (!this.agentProfile) this.agentProfile = {};
  if (!this.agentProfile.slug) {
    const base = String(this.name || "agent")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    // the last 6 characters of the id keep two "Ali Khan"s apart
    this.agentProfile.slug = `${base || "agent"}-${String(this._id).slice(-6)}`;
  }
});

// Turn a plain password into a bcrypt hash before saving it
userSchema.statics.hashPassword = function (plainPassword) {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
};

// Set a new password. passwordChangedAt is set 1 second in the past so the fresh token
// we issue right after (its time is rounded down to whole seconds) is still accepted.
userSchema.methods.setPassword = async function (plainPassword) {
  this.passwordHash = await this.constructor.hashPassword(plainPassword);
  this.passwordChangedAt = new Date(Date.now() - 1000);
};

// Was this token issued before the last password change?
userSchema.methods.changedPasswordAfter = function (tokenIssuedAtSeconds) {
  if (!this.passwordChangedAt) return false;
  return tokenIssuedAtSeconds * 1000 < this.passwordChangedAt.getTime();
};

// Check a typed password against the stored hash.
// The user must have been loaded with .select("+passwordHash").
userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

const User = mongoose.model("User", userSchema);

export default User;
