import { z } from "zod";
import { normalizePhone } from "../utils/phone.js";
import { PUBLICATION_STATUSES } from "../models/Property.js";
import { ENTITY_TYPES } from "../models/ActivityLog.js";
import { q } from "./propertyValidators.js";

// Module 8 validators: agency settings, testimonials, reports and the activity log.

const notEmpty = (d) => Object.keys(d).length > 0;

// Text the Admin may also CLEAR: "" is allowed and means "remove this value"
const text = (max) => z.string().trim().max(max, `Must be at most ${max} characters`);

// A phone that is stored normalized (923001234567) so tel: and wa.me links just work. "" clears it.
const phone = z
  .string()
  .trim()
  .max(20)
  .refine((v) => v === "" || normalizePhone(v) !== null, { message: "Enter a valid Pakistani number, e.g. 0300 1234567" })
  .transform((v) => (v === "" ? "" : normalizePhone(v)));

// Only https:// links: blocks "javascript:" and other dangerous links on the public website
const httpsUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https:\/\/[^\s<>"]+\.[^\s<>"]+$/i.test(v), { message: "Use a full https:// link" });

const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #0E3B2E");

// PATCH /api/settings (Admin). Every field optional; send only what changed.
export const updateSettingsSchema = z
  .object({
    agencyName: z.string().trim().min(2, "At least 2 characters").max(120),
    constructionBrandName: text(100),
    description: text(2000),
    email: z.union([z.literal(""), z.email("Enter a valid email").max(254)]),
    phone,
    whatsappNumber: phone,
    address: text(300),
    city: text(60),
    socialLinks: z
      .object({ facebook: httpsUrl, instagram: httpsUrl, youtube: httpsUrl, tiktok: httpsUrl, linkedin: httpsUrl, x: httpsUrl })
      .partial()
      .strict(),
    theme: z.object({ primaryColor: hex, accentColor: hex }).partial().strict(),
    seoTitle: text(70),
    seoDescription: text(160),
    referenceCodePrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,5}$/, "Use 2 to 5 letters, e.g. EP"),
  })
  .partial()
  .strict()
  .refine(notEmpty, { message: "Nothing to update" });

// ---- Testimonials ----
const testimonialFields = {
  customerName: z.string({ error: "Customer name is required" }).trim().min(2, "At least 2 characters").max(100),
  locationNote: text(120),
  text: z.string({ error: "Write what the customer said" }).trim().min(10, "At least 10 characters").max(1000),
  rating: z.number().int().min(1).max(5).nullable(),
  publicationStatus: z.enum(PUBLICATION_STATUSES, { error: "Choose draft, published or archived" }),
  displayOrder: z.number({ error: "Order must be a number" }).int().min(0).max(9999),
};

export const createTestimonialSchema = z.object(testimonialFields).partial().required({ customerName: true, text: true }).strict();
export const updateTestimonialSchema = z.object(testimonialFields).partial().strict().refine(notEmpty, { message: "Nothing to update" });

export const listTestimonialsQuerySchema = z.object({
  publicationStatus: q(z.enum(PUBLICATION_STATUSES).optional()),
  search: q(z.string().trim().max(100).optional()),
  page: q(z.coerce.number().int().min(1).default(1)),
  limit: q(z.coerce.number().int().min(1).max(50).default(20)),
});

// ---- Reports and activity: dates are Karachi calendar days "YYYY-MM-DD" ----
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-01-31")
  .refine(
    (v) => {
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v; // rejects 2026-02-30
    },
    { message: "This date does not exist" }
  );

export const reportsQuerySchema = z
  .object({ from: q(day.optional()), to: q(day.optional()) })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: "'From' must be before 'To'", path: ["to"] });

export const activityQuerySchema = z.object({
  entityType: q(z.enum(ENTITY_TYPES).optional()),
  action: q(z.string().trim().regex(/^[a-z_]{2,40}$/).optional()),
  actor: q(z.string().regex(/^[a-f\d]{24}$/i, "Invalid user").optional()),
  from: q(day.optional()),
  to: q(day.optional()),
  search: q(z.string().trim().max(100).optional()),
  page: q(z.coerce.number().int().min(1).default(1)),
  limit: q(z.coerce.number().int().min(1).max(100).default(30)),
});

export const publicTestimonialsQuerySchema = z.object({
  limit: q(z.coerce.number().int().min(1).max(30).default(12)),
});
