import mongoose from "mongoose";

export const APPOINTMENT_STATUSES = ["pending", "confirmed", "completed", "cancelled", "rescheduled"];

// ---------- The state machine ----------
// Which status may follow which. Anything not listed is refused (409).
// completed / cancelled / rescheduled are FINAL: a rescheduled visit lives on as a NEW
// appointment (rescheduledFrom → the old one), so the old record keeps its history unchanged.
export const NEXT_STATUSES = {
  pending: ["confirmed", "completed", "cancelled", "rescheduled"],
  confirmed: ["completed", "cancelled", "rescheduled"],
  completed: [],
  cancelled: [],
  rescheduled: [],
};
export const OPEN_APPOINTMENT_STATUSES = ["pending", "confirmed"]; // still going to happen
export const canMove = (from, to) => NEXT_STATUSES[from]?.includes(to) ?? false;

export const MIN_DURATION = 15;
export const MAX_DURATION = 480;

const { Schema } = mongoose;

const historySchema = new Schema(
  {
    from: { type: String, enum: [...APPOINTMENT_STATUSES, null], default: null }, // null = created
    to: { type: String, enum: APPOINTMENT_STATUSES, required: true },
    by: { type: Schema.Types.ObjectId, ref: "User", default: null },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 2000 },
  },
  { _id: false }
);

const noteSchema = new Schema({
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  author: { type: Schema.Types.ObjectId, ref: "User" },
  createdAt: { type: Date, default: Date.now },
});

const appointmentSchema = new Schema(
  {
    agencyId: { type: Schema.Types.ObjectId, ref: "Agency", required: true },

    // Every visit comes from a lead (Module 6)
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true },
    propertyId: { type: Schema.Types.ObjectId, ref: "Property", default: null },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null }, // Module 9
    projectUnitId: { type: Schema.Types.ObjectId, ref: "ProjectUnit", default: null }, // Module 9
    listingSnapshot: { referenceCode: String, title: String },

    assignedAgent: { type: Schema.Types.ObjectId, ref: "User", required: true },
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    customerPhone: { type: String, required: true, match: /^92\d{9,10}$/ }, // normalized, from the lead

    // Times are stored in UTC (MongoDB Dates are always UTC). The API accepts and shows Pakistan time.
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, min: MIN_DURATION, max: MAX_DURATION, default: 60 },
    endsAt: { type: Date, required: true }, // scheduledAt + duration, kept by the server (for clash queries)
    locationNote: { type: String, trim: true, maxlength: 300, default: "" },

    status: { type: String, enum: APPOINTMENT_STATUSES, default: "pending" },
    statusHistory: { type: [historySchema], default: [] },
    cancelReason: { type: String, trim: true, maxlength: 1000 },
    outcomeNotes: { type: String, trim: true, maxlength: 3000 },
    notes: { type: [noteSchema], default: [] },

    // Reschedule chain: old visit (status "rescheduled") → new visit
    rescheduledFrom: { type: Schema.Types.ObjectId, ref: "Appointment", default: null },
    rescheduledTo: { type: Schema.Types.ObjectId, ref: "Appointment", default: null },

    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, toJSON: { transform: (doc, ret) => (delete ret.__v, ret) } }
);

// endsAt always follows scheduledAt + duration
appointmentSchema.pre("validate", function () {
  if (this.scheduledAt) this.endsAt = new Date(this.scheduledAt.getTime() + (this.durationMinutes ?? 60) * 60_000);
});

// ---------- Indexes ----------
appointmentSchema.index({ agencyId: 1, scheduledAt: 1 }); // today / upcoming / calendar week
appointmentSchema.index({ agencyId: 1, assignedAgent: 1, status: 1, scheduledAt: 1 }); // "My appointments" + clash check
appointmentSchema.index({ agencyId: 1, leadId: 1, scheduledAt: -1 }); // a lead's visits
appointmentSchema.index({ agencyId: 1, propertyId: 1 }); // delete rule for listings

const Appointment = mongoose.model("Appointment", appointmentSchema);
export default Appointment;
