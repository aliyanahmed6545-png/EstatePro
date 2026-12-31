import { z } from "zod";
import { normalizePhone } from "../utils/phone.js";
import { nameField } from "./authValidators.js";
import { objectIdField } from "./propertyValidators.js";
import { LEAD_SOURCES, LEAD_STATUSES, INQUIRY_TYPES, CONSTRUCTION_SERVICES } from "../models/Lead.js";
import { PROPERTY_TYPES, PURPOSES, AREA_UNIT_NAMES } from "../models/Property.js";

// ---------- Small rules ----------

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .optional()
    .transform((v) => v || undefined);

// A customer's phone is REQUIRED. We keep what they typed (for display) and add the
// normalized form 923001234567 (for matching repeat customers and WhatsApp links).
const customerPhoneField = z
  .string({ error: "Phone is required" })
  .trim()
  .min(1, "Phone is required")
  .max(20)
  .refine((v) => normalizePhone(v) !== null, { message: "Enter a valid Pakistani phone number, e.g. 0300 1234567" });

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .optional()
  .transform((v) => v || undefined)
  .pipe(z.email("Enter a valid email address").optional());

// "2026-12-20" (a day in Pakistan time). Stored as UTC: 2026-12-19T19:00:00Z = 20 Dec 00:00 PKT.
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const toKarachiStart = (day) => new Date(`${day}T00:00:00+05:00`);
const dayField = z.string().regex(DAY, "Use the format YYYY-MM-DD").refine((d) => !Number.isNaN(toKarachiStart(d).getTime()), "Invalid date");

// A visit date must be today or later (Pakistan time), and not absurdly far away
const visitDateField = dayField
  .refine((d) => {
    const todayPk = new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10);
    return d >= todayPk;
  }, "Choose today or a later date")
  .refine((d) => toKarachiStart(d) - Date.now() < 366 * 24 * 3600 * 1000, "Choose a date within one year")
  .transform(toKarachiStart);

// Hidden "website" field (honeypot). People never see it, so they leave it empty;
// simple spam bots fill every field. The controller checks it.
const honeypot = z.string().max(500).optional();

const referenceCodeField = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{1,6}-\d{1,9}$/, "Invalid reference code");

// ---------- Public (website, no login) ----------
// .strict(): ANY extra key (status, assignedAgent, agencyId, notes, source...) → 400.
// The public can only describe themselves and what they want; staff decide the rest.

// POST /api/public/inquiries — a listing inquiry (referenceCode) or a general contact message
export const publicInquirySchema = z
  .object({
    customerName: nameField,
    phone: customerPhoneField,
    email: optionalEmail,
    message: optionalText(2000),
    // A property, plot or project unit by its EP code — or a whole project by its slug (Module 9)
    referenceCode: referenceCodeField.optional(),
    projectSlug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,200}$/, "Invalid project").optional(),
    preferredVisitDate: visitDateField.optional(),
    consentGiven: z.literal(true, { error: "Please agree to be contacted" }),
    website: honeypot,
  })
  .strict()
  .refine((d) => !(d.referenceCode && d.projectSlug), { message: "Send a reference code or a project, not both", path: ["projectSlug"] })
  .refine((d) => d.referenceCode || d.projectSlug || (d.message && d.message.length >= 5), {
    message: "Please write your message (at least 5 characters)",
    path: ["message"],
  });

// POST /api/public/listing-requests — "Sell or rent your property"
export const publicListingRequestSchema = z
  .object({
    customerName: nameField,
    phone: customerPhoneField,
    email: optionalEmail,
    consentGiven: z.literal(true, { error: "Please agree to be contacted" }),
    website: honeypot,
    listingRequestDetails: z
      .object({
        propertyType: z.enum(PROPERTY_TYPES, { error: "Choose a property type" }),
        purpose: z.enum(PURPOSES, { error: "Choose sale or rent" }),
        location: z
          .object({
            city: z.string({ error: "City is required" }).trim().min(1, "City is required").max(60),
            society: optionalText(60),
            block: optionalText(60),
          })
          .strict(),
        size: z
          .object({
            value: z.number({ error: "Size must be a number" }).positive("Size must be more than 0").max(1_000_000),
            unit: z.enum(AREA_UNIT_NAMES, { error: "Choose a unit" }),
          })
          .strict()
          .optional(),
        expectedPrice: z.number().int().min(0).max(100_000_000_000).optional(),
        description: optionalText(3000),
      })
      .strict(),
  })
  .strict();

// A desired start day: today or later, within 3 years (Pakistan time)
const startDateField = dayField
  .refine((d) => d >= new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10), "Choose today or a later date")
  .refine((d) => toKarachiStart(d) - Date.now() < 3 * 366 * 24 * 3600 * 1000, "Choose a date within three years")
  .transform(toKarachiStart);

// POST /api/public/construction-inquiries — Module 10 "Build my house" form.
// Like every public form: .strict(), so status, assignedAgent, agencyId, source, notes… are refused (400).
export const publicConstructionInquirySchema = z
  .object({
    customerName: nameField,
    phone: customerPhoneField,
    email: optionalEmail,
    consentGiven: z.literal(true, { error: "Please agree to be contacted" }),
    website: honeypot,
    constructionDetails: z
      .object({
        requestedService: z.enum(CONSTRUCTION_SERVICES, { error: "Choose a service" }),
        siteLocation: z
          .object({
            city: z.string({ error: "City is required" }).trim().min(1, "City is required").max(60),
            society: optionalText(60),
            block: optionalText(60),
            address: optionalText(200),
          })
          .strict(),
        plotSize: z
          .object({
            value: z.number({ error: "Size must be a number" }).positive("Size must be more than 0").max(1_000_000),
            unit: z.enum(AREA_UNIT_NAMES, { error: "Choose a unit" }),
          })
          .strict()
          .optional(),
        estimatedBudget: z.number({ error: "Budget must be a number" }).int().min(0).max(100_000_000_000).optional(),
        desiredStartDate: startDateField.optional(),
        description: optionalText(3000),
      })
      .strict(),
  })
  .strict();

// ---------- Staff (dashboard) ----------

const leadInfoFields = {
  customerName: nameField,
  phone: customerPhoneField,
  email: optionalEmail,
  message: optionalText(3000),
  preferredVisitDate: visitDateField.nullable(),
};

// POST /api/leads — staff record a WhatsApp / phone / walk-in inquiry by hand
export const createLeadSchema = z
  .object({
    ...leadInfoFields,
    preferredVisitDate: leadInfoFields.preferredVisitDate.optional(),
    source: z.enum(LEAD_SOURCES.filter((s) => s !== "website"), { error: "Choose WhatsApp, phone, walk-in or other" }),
    inquiryType: z.enum(["property", "standalone_plot", "project", "project_unit", "general_contact"]).optional(), // set from the listing when one is chosen
    propertyId: objectIdField.optional(),
    projectUnitId: objectIdField.optional(), // Module 9
    projectId: objectIdField.optional(), // Module 9 (a whole project)
    assignedAgent: objectIdField.nullable().optional(), // Admin only (Agents get themselves)
    note: optionalText(2000), // first note
  })
  .strict()
  .refine((d) => [d.propertyId, d.projectUnitId, d.projectId].filter(Boolean).length <= 1, {
    message: "Choose one listing, unit or project",
    path: ["propertyId"],
  });

// PATCH /api/leads/:id — customer details (and, for Admin, the listing created from a request)
export const updateLeadSchema = z
  .object({
    ...leadInfoFields,
    createdListingId: objectIdField.nullable(),
  })
  .partial()
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Nothing to update" });

export const assignLeadSchema = z.object({ assignedAgent: objectIdField.nullable({ error: "Choose an agent, or null to unassign" }) }).strict();

export const leadStatusSchema = z
  .object({
    status: z.enum(LEAD_STATUSES, { error: "Choose a status" }),
    note: optionalText(2000), // optional reason, saved as a note
  })
  .strict();

export const addNoteSchema = z.object({ text: z.string({ error: "Write a note" }).trim().min(1, "Write a note").max(2000) }).strict();

const q = (schema) => z.preprocess((v) => (v === "" ? undefined : v), schema);

// GET /api/leads
export const listLeadsQuerySchema = z
  .object({
    search: q(z.string().trim().max(100).optional()),
    status: q(z.enum(LEAD_STATUSES).optional()),
    inquiryType: q(z.enum(INQUIRY_TYPES).optional()),
    requestedService: q(z.enum(CONSTRUCTION_SERVICES).optional()), // Module 10 (construction inquiries)
    source: q(z.enum(LEAD_SOURCES).optional()),
    assignedAgent: q(z.union([objectIdField, z.literal("unassigned")]).optional()),
    from: q(dayField.optional()),
    to: q(dayField.optional()),
    sort: q(z.enum(["newest", "oldest", "updated"]).default("newest")),
    page: q(z.coerce.number().int().min(1).default(1)),
    limit: q(z.coerce.number().int().min(1).max(50).default(20)),
  })
  .refine((d) => !d.from || !d.to || d.from <= d.to, { message: "'From' must be before 'To'", path: ["to"] });

export { toKarachiStart };
