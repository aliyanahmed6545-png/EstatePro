import { z } from "zod";
import {
  PLOT_TYPES,
  POSSESSION_VALUES,
  DEVELOPMENT_STATUSES,
  PLOT_CATEGORIES,
  isPlotType,
  PROPERTY_TYPES,
  PURPOSES,
  AVAILABILITY_STATUSES,
  PUBLICATION_STATUSES,
  AREA_UNIT_NAMES,
} from "../models/Property.js";
import { phoneField } from "./authValidators.js";

// ---------- Small reusable rules ----------

// Optional text: "" becomes "not set"
export const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .optional()
    .transform((value) => value || undefined);

export const objectIdField = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const MAX_PRICE = 100_000_000_000; // 10,000 crore: far above any real listing, stops typing mistakes

export const priceField = z
  .number({ error: "Price must be a number" })
  .int("Price must be a whole number of rupees")
  .min(0)
  .max(MAX_PRICE);

export const countField = (max) => z.number().int().min(0).max(max).nullable().optional();

// Only real Google Maps links over https. A free-text URL could be "javascript:..." and
// turn into an attack when the public website renders it as a link.
const MAP_HOSTS = ["google.com", "www.google.com", "maps.google.com", "goo.gl", "maps.app.goo.gl"];
export const mapUrlField = z
  .string()
  .trim()
  .max(500)
  .optional()
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const url = new URL(value);
        return url.protocol === "https:" && MAP_HOSTS.includes(url.hostname);
      } catch {
        return false;
      }
    },
    { message: "Paste a Google Maps link (https://maps.google.com/… or https://maps.app.goo.gl/…)" }
  )
  .transform((value) => value || undefined);

// Shared Listing Rule 1: the shape is checked here. Whether the values exist in the agency's
// location list (stored in the database) is checked in the controller with assertValidLocation().
export const locationField = z.object({
  city: z.string({ error: "Choose a city" }).trim().min(1, "Choose a city"),
  society: z.string({ error: "Choose a society" }).trim().min(1, "Choose a society"),
  phase: optionalText(60),
  block: optionalText(60),
  address: optionalText(200),
  mapUrl: mapUrlField,
});

export const areaField = z.object({
  value: z.number({ error: "Size must be a number" }).positive("Size must be more than 0").max(1_000_000),
  unit: z.enum(AREA_UNIT_NAMES, { error: "Choose a unit" }),
});

// Remove empty and duplicate features ("Car porch" twice → once)
export const featuresField = z
  .array(z.string().trim().max(60, "Each feature must be at most 60 characters"))
  .max(30, "At most 30 features")
  .transform((list) => [...new Set(list.filter(Boolean))]);

const ownerDetailsField = z.object({
  name: optionalText(100),
  phone: phoneField,
  demandPrice: priceField.nullable().optional(),
  notes: optionalText(2000),
});

// Module 4. plotCategory is NOT accepted: the server sets it from the type (residential_plot → residential),
// so the two can never disagree.
const plotDetailsField = z.object({
  plotNumber: optionalText(30),
  streetNumber: optionalText(30),
  isCorner: z.boolean().optional(),
  isParkFacing: z.boolean().optional(),
  isMainRoadFacing: z.boolean().optional(),
  possession: z.enum(POSSESSION_VALUES, { error: "Choose available or not available" }).optional(),
  developmentStatus: z.enum(DEVELOPMENT_STATUSES, { error: "Choose developed or under development" }).optional(),
});

// Every field a property form can send. No defaults here: on PATCH a missing field must
// mean "leave unchanged", not "reset to default". Defaults live in the model.
const editableFields = {
  title: z.string({ error: "Title is required" }).trim().min(5, "Title must be at least 5 characters").max(150),
  description: z.string().trim().max(5000, "Description must be at most 5000 characters"),
  propertyType: z.enum(PROPERTY_TYPES, { error: "Choose a property type" }),
  purpose: z.enum(PURPOSES, { error: "Choose sale or rent" }),
  location: locationField,
  price: priceField.nullable(),
  priceOnRequest: z.boolean(),
  isNegotiable: z.boolean(),
  area: areaField.nullable(),
  bedrooms: countField(50),
  bathrooms: countField(50),
  floors: countField(100),
  furnished: z.boolean(),
  features: featuresField,
  ownerDetails: ownerDetailsField.nullable(),
  plotDetails: plotDetailsField.nullable(),
  availabilityStatus: z.enum(AVAILABILITY_STATUSES, { error: "Choose an availability status" }),
};

const notEmpty = (data) => Object.keys(data).length > 0;

// ---------- Request schemas ----------

// POST /api/properties (Admin). Title, type, purpose and location are needed even for a draft;
// everything else may be filled in later (publishing checks the rest).
// Plot rules, checked early so the user gets a clear message (the model checks them again on save)
const plotRules = (data, ctx) => {
  if (!data.propertyType) return; // PATCH without a type change: the model checks the final document
  const add = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
  if (isPlotType(data.propertyType)) {
    // Missing plotDetails is decided by the model (on PATCH the saved document may already have them)
    if (data.plotDetails === null) add("plotDetails", "Plot details are required for a plot");
    for (const field of ["bedrooms", "bathrooms", "floors"]) {
      if (data[field] != null) add(field, `A plot has no ${field}`);
    }
    if (data.furnished) add("furnished", "A plot can't be furnished");
  } else if (data.plotDetails) {
    add("plotDetails", "Plot details are only for plot types (residential or commercial plot)");
  }
};

export const createPropertySchema = z
  .object({
  ...editableFields,
  description: editableFields.description.optional(),
  price: editableFields.price.optional(),
  priceOnRequest: editableFields.priceOnRequest.optional(),
  isNegotiable: editableFields.isNegotiable.optional(),
  area: editableFields.area.optional(),
  furnished: editableFields.furnished.optional(),
  features: editableFields.features.optional(),
  ownerDetails: editableFields.ownerDetails.optional(),
  plotDetails: editableFields.plotDetails.optional(),
  availabilityStatus: editableFields.availabilityStatus.optional(),
  assignedAgent: objectIdField.nullable().optional(),
  })
  .superRefine(plotRules);

// PATCH /api/properties/:id as Admin: any editable field
export const adminUpdatePropertySchema = z
  .object(editableFields)
  .partial()
  .refine(notEmpty, { message: "Nothing to update" })
  .superRefine(plotRules);

// Decision 1: what an assigned Agent may change
export const AGENT_EDITABLE_FIELDS = [
  "availabilityStatus",
  "description",
  "features",
  "bedrooms",
  "bathrooms",
  "floors",
  "furnished",
  "ownerDetails",
  "plotDetails", // possession, development, corner… (the model still refuses plot details on a building)
];

export const agentUpdatePropertySchema = z
  .object(Object.fromEntries(AGENT_EDITABLE_FIELDS.map((field) => [field, editableFields[field]])))
  .partial()
  .refine(notEmpty, { message: "Nothing to update" });

// PATCH /api/properties/:id/publication
export const publicationSchema = z
  .object({
    publicationStatus: z.enum(PUBLICATION_STATUSES, { error: "Choose draft, published or archived" }).optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine(notEmpty, { message: "Nothing to update" });

// PATCH /api/properties/:id/assign   { assignedAgent: "<id>" } or { assignedAgent: null } to unassign
export const assignSchema = z.object({
  assignedAgent: objectIdField.nullable({ error: "Choose an agent, or null to unassign" }),
});

// ---------- Query strings (always text, so numbers are converted) ----------

// "?city=" (empty) is treated as "no filter"
export const q = (schema) => z.preprocess((value) => (value === "" ? undefined : value), schema);

const listCommon = {
  search: q(z.string().trim().max(100).optional()),
  propertyType: q(z.enum(PROPERTY_TYPES).optional()),
  purpose: q(z.enum(PURPOSES).optional()),
  city: q(z.string().trim().max(60).optional()),
  society: q(z.string().trim().max(60).optional()),
  minPrice: q(z.coerce.number().int().min(0).optional()),
  maxPrice: q(z.coerce.number().int().min(0).optional()),
  page: q(z.coerce.number().int().min(1).default(1)),
  phase: q(z.string().trim().max(60).optional()),
  block: q(z.string().trim().max(60).optional()),
  minArea: q(z.coerce.number().positive().optional()),
  maxArea: q(z.coerce.number().positive().optional()),
  areaUnit: q(z.enum(AREA_UNIT_NAMES).default("marla")),
  // Module 4: kind=plot → plot types only, kind=building → houses, shops… only
  kind: q(z.enum(["plot", "building"]).optional()),
  plotCategory: q(z.enum(PLOT_CATEGORIES).optional()),
  isCorner: q(z.enum(["true"]).optional()),
  isParkFacing: q(z.enum(["true"]).optional()),
  isMainRoadFacing: q(z.enum(["true"]).optional()),
  possession: q(z.enum(POSSESSION_VALUES).optional()),
  developmentStatus: q(z.enum(DEVELOPMENT_STATUSES).optional()),
};

export const STAFF_SORTS = ["newest", "oldest", "price_asc", "price_desc", "size_asc", "size_desc", "updated"];

// GET /api/properties (dashboard)
export const staffListQuerySchema = z.object({
  ...listCommon,
  availabilityStatus: q(z.enum(AVAILABILITY_STATUSES).optional()),
  publicationStatus: q(z.enum(PUBLICATION_STATUSES).optional()),
  assignedAgent: q(z.union([objectIdField, z.literal("unassigned")]).optional()),
  isFeatured: q(z.enum(["true", "false"]).optional()),
  sort: q(z.enum(STAFF_SORTS).default("newest")),
  limit: q(z.coerce.number().int().min(1).max(50).default(20)),
});

export const PUBLIC_SORTS = ["newest", "price_asc", "price_desc", "size_asc", "size_desc"];

// GET /api/public/properties (website)
export const publicListQuerySchema = z.object({
  ...listCommon,
  availabilityStatus: q(z.enum(AVAILABILITY_STATUSES).optional()),
  minBedrooms: q(z.coerce.number().int().min(0).max(50).optional()),
  featured: q(z.enum(["true"]).optional()),
  sort: q(z.enum(PUBLIC_SORTS).default("newest")),
  limit: q(z.coerce.number().int().min(1).max(24).default(12)),
});
