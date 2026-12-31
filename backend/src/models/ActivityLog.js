import mongoose from "mongoose";

// Module 8 — "who did what, when". One row per important staff action (create, update, publish,
// assign, status change, login…). Append-only: rows are never edited, so it is a trustworthy record.
const { Schema } = mongoose;

export const ENTITY_TYPES = ["user", "agent", "property", "lead", "appointment", "project", "unit", "portfolio", "testimonial", "settings", "auth"];

const activityLogSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },
    actor: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorName: { type: String, trim: true }, // a copy: still readable if the user is deleted later
    action: { type: String, required: true, maxlength: 40 }, // "create", "update", "publish", "assign", "status", "login"…
    entityType: { type: String, enum: ENTITY_TYPES, required: true },
    entityId: { type: Schema.Types.ObjectId, default: null },
    summary: { type: String, required: true, maxlength: 300 }, // "Published EP-1042 · 10 Marla house"
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { transform: (doc, ret) => (delete ret.__v, ret) } }
);

activityLogSchema.index({ agencyId: 1, createdAt: -1 }); // newest first (dashboard, log page)
activityLogSchema.index({ agencyId: 1, entityType: 1, createdAt: -1 }); // filter by type
activityLogSchema.index({ agencyId: 1, actor: 1, createdAt: -1 }); // filter by person

const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);
export default ActivityLog;
