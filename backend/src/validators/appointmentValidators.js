import { z } from "zod";
import { objectIdField } from "./propertyValidators.js";
import { APPOINTMENT_STATUSES, MIN_DURATION, MAX_DURATION } from "../models/Appointment.js";
import { LEAD_STATUSES } from "../models/Lead.js";

// ---------- Time: Pakistan in, UTC stored ----------
// Pakistan is always UTC+05:00 (no daylight saving), so a fixed offset is exact.
// "2026-12-20T15:30" (what the form sends) is read as 3:30 pm IN PAKISTAN, whatever timezone
// the server itself runs in. A full ISO time with Z or an offset is also accepted.
export const PK_OFFSET = "+05:00";
const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export const parsePakistanTime = (value) => new Date(LOCAL.test(value) ? `${value}:00${PK_OFFSET}` : value);

const timeField = z
  .string({ error: "Choose a date and time" })
  .trim()
  .refine((v) => LOCAL.test(v) || ISO.test(v), "Use the format YYYY-MM-DDTHH:mm (Pakistan time)")
  .transform(parsePakistanTime)
  .refine((d) => !Number.isNaN(d.getTime()), "Invalid date or time")
  .refine((d) => d.getTime() > Date.now() - 5 * 60_000, "Choose a time in the future")
  .refine((d) => d.getTime() - Date.now() < 366 * 24 * 3600_000, "Choose a time within one year");

const durationField = z
  .number({ error: "Duration must be a number of minutes" })
  .int()
  .min(MIN_DURATION, `At least ${MIN_DURATION} minutes`)
  .max(MAX_DURATION, `At most ${MAX_DURATION / 60} hours`);

const text = (max, required) => {
  const base = z.string().trim().max(max, `At most ${max} characters`);
  return required ? base.min(3, required) : base.optional().transform((v) => v || undefined);
};

// ---------- Request schemas (all .strict(): unknown keys → 400) ----------

// POST /api/appointments (Admin). Customer and listing come from the lead; agent defaults to the lead's agent.
export const createAppointmentSchema = z
  .object({
    leadId: objectIdField,
    propertyId: objectIdField.nullable().optional(), // undefined = the lead's listing; null = no listing
    assignedAgent: objectIdField.optional(),
    scheduledAt: timeField,
    durationMinutes: durationField.optional(),
    locationNote: text(300),
    note: text(2000),
    allowClash: z.boolean().optional(), // true = "schedule anyway" after a clash warning
  })
  .strict();

// PATCH /api/appointments/:id (Admin) — agent, duration, place. The time changes only through /reschedule.
export const updateAppointmentSchema = z
  .object({
    assignedAgent: objectIdField,
    durationMinutes: durationField,
    locationNote: z.string().trim().max(300),
    allowClash: z.boolean(),
  })
  .partial()
  .strict()
  .refine((d) => Object.keys(d).some((k) => k !== "allowClash"), { message: "Nothing to update" });

export const confirmSchema = z.object({ note: text(2000) }).strict();

export const rescheduleSchema = z
  .object({
    scheduledAt: timeField,
    durationMinutes: durationField.optional(),
    reason: text(1000),
    allowClash: z.boolean().optional(),
  })
  .strict();

export const cancelSchema = z.object({ reason: text(1000, "Write why the visit was cancelled") }).strict();

// Completing a visit can also move the lead on (e.g. interested, converted)
export const completeSchema = z
  .object({
    outcomeNotes: text(3000, "Write what happened at the visit"),
    leadStatus: z.enum(LEAD_STATUSES.filter((s) => !["new", "visit_scheduled"].includes(s))).optional(),
  })
  .strict();

export const appointmentNoteSchema = z.object({ text: z.string({ error: "Write a note" }).trim().min(1, "Write a note").max(2000) }).strict();

const q = (schema) => z.preprocess((v) => (v === "" ? undefined : v), schema);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/appointments?view=today|upcoming|past|all&status=&assignedAgent=&leadId=&from=&to=&page=&limit=
export const listAppointmentsQuerySchema = z
  .object({
    view: q(z.enum(["today", "upcoming", "past", "all"]).default("all")),
    status: q(z.enum(APPOINTMENT_STATUSES).optional()),
    assignedAgent: q(objectIdField.optional()),
    leadId: q(objectIdField.optional()),
    from: q(z.string().regex(DAY, "Use YYYY-MM-DD").optional()),
    to: q(z.string().regex(DAY, "Use YYYY-MM-DD").optional()),
    page: q(z.coerce.number().int().min(1).default(1)),
    limit: q(z.coerce.number().int().min(1).max(200).default(20)), // up to 200 for a calendar week
  })
  .refine((d) => !d.from || !d.to || d.from <= d.to, { message: "'From' must be before 'To'", path: ["to"] });
