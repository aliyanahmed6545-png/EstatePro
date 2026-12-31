import { z } from "zod";
import { PROJECT_TYPES, PROJECT_STATUSES, MAX_AMENITIES } from "../models/Project.js";
import { UNIT_TYPES, MIN_FLOOR, MAX_FLOOR } from "../models/ProjectUnit.js";
import { AVAILABILITY_STATUSES, PUBLICATION_STATUSES, PURPOSES } from "../models/Property.js";
import {
  optionalText,
  priceField,
  countField,
  locationField,
  areaField,
  featuresField,
  objectIdField,
  q,
} from "./propertyValidators.js";

const notEmpty = (d) => Object.keys(d).length > 0;

// "2027-06-30" → a date (day precision is enough for completion dates)
const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")
  .transform((d) => new Date(`${d}T00:00:00+05:00`))
  .refine((d) => !Number.isNaN(d.getTime()), "Invalid date");

// Only http(s) links: a "javascript:" link would be dangerous on the website
const websiteField = z
  .string()
  .trim()
  .max(300)
  .optional()
  .refine((v) => !v || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v), "Enter a full link starting with https://")
  .transform((v) => v || undefined);

const developerField = z
  .object({
    name: optionalText(100),
    phone: optionalText(20),
    website: websiteField,
    about: optionalText(2000),
  })
  .strict();

const amenitiesField = z
  .array(z.string().trim().max(60, "Each amenity must be at most 60 characters"))
  .max(MAX_AMENITIES, `At most ${MAX_AMENITIES} amenities`)
  .transform((list) => [...new Set(list.filter(Boolean))]);

// ---------- Projects ----------

const projectFields = {
  projectName: z.string({ error: "Project name is required" }).trim().min(3, "At least 3 characters").max(120),
  description: z.string().trim().max(8000),
  projectType: z.enum(PROJECT_TYPES, { error: "Choose a project type" }),
  developerDetails: developerField.nullable(),
  location: locationField,
  amenities: amenitiesField,
  numberOfFloors: countField(200),
  totalUnits: countField(100000),
  startingPrice: priceField.nullable(),
  priceOnRequest: z.boolean(),
  installmentAvailable: z.boolean(),
  installmentNote: optionalText(300),
  expectedCompletionDate: dateField.nullable(),
  actualCompletionDate: dateField.nullable(),
  status: z.enum(PROJECT_STATUSES, { error: "Choose a project status" }),
};

// POST /api/projects — name, type and location are needed even for a draft
export const createProjectSchema = z
  .object(projectFields)
  .partial()
  .required({ projectName: true, projectType: true, location: true })
  .strict();

export const updateProjectSchema = z.object(projectFields).partial().strict().refine(notEmpty, { message: "Nothing to update" });

export const publicationSchema = z
  .object({
    publicationStatus: z.enum(PUBLICATION_STATUSES, { error: "Choose draft, published or archived" }).optional(),
    isFeatured: z.boolean().optional(),
  })
  .strict()
  .refine(notEmpty, { message: "Nothing to update" });

export const listProjectsQuerySchema = z.object({
  search: q(z.string().trim().max(100).optional()),
  status: q(z.enum(PROJECT_STATUSES).optional()),
  projectType: q(z.enum(PROJECT_TYPES).optional()),
  publicationStatus: q(z.enum(PUBLICATION_STATUSES).optional()),
  city: q(z.string().trim().max(60).optional()),
  page: q(z.coerce.number().int().min(1).default(1)),
  limit: q(z.coerce.number().int().min(1).max(50).default(20)),
});

// ---------- Units ----------

const floorField = z.number({ error: "Floor must be a number" }).int().min(MIN_FLOOR, "Lowest is basement 5").max(MAX_FLOOR).nullable();

const unitFields = {
  unitNumber: z.string({ error: "Unit number is required" }).trim().min(1, "Unit number is required").max(30),
  unitType: z.enum(UNIT_TYPES, { error: "Choose a unit type" }),
  floor: floorField,
  block: optionalText(60),
  area: areaField.nullable(),
  bedrooms: countField(50),
  bathrooms: countField(50),
  price: priceField.nullable(),
  priceOnRequest: z.boolean(),
  isNegotiable: z.boolean(),
  installmentAvailable: z.boolean(),
  installmentNote: optionalText(300),
  purpose: z.enum(PURPOSES, { error: "Choose sale or rent" }),
  description: z.string().trim().max(5000),
  features: featuresField,
  availabilityStatus: z.enum(AVAILABILITY_STATUSES, { error: "Choose an availability status" }),
};

// POST /api/projects/:id/units
export const createUnitSchema = z
  .object({ ...unitFields, assignedAgent: objectIdField.nullable() })
  .partial()
  .required({ unitNumber: true, unitType: true, purpose: true })
  .strict();

// PATCH /api/units/:id (Admin)
export const adminUpdateUnitSchema = z.object(unitFields).partial().strict().refine(notEmpty, { message: "Nothing to update" });

// Student's decision: the assigned Agent may change availability and the description only
export const AGENT_UNIT_FIELDS = ["availabilityStatus", "description"];
export const agentUpdateUnitSchema = z
  .object({ availabilityStatus: unitFields.availabilityStatus, description: unitFields.description })
  .partial()
  .strict()
  .refine(notEmpty, { message: "Nothing to update" });

export const assignUnitSchema = z.object({ assignedAgent: objectIdField.nullable({ error: "Choose an agent, or null to unassign" }) }).strict();

// POST /api/projects/:id/units/bulk — e.g. prefix "G-", from 1 to 20, digits 2 → G-01 … G-20
export const MAX_BULK_UNITS = 200;
export const bulkUnitsSchema = z
  .object({
    prefix: z.string().trim().max(20).default(""),
    suffix: z.string().trim().max(20).default(""),
    from: z.number({ error: "Enter the first number" }).int().min(0).max(99999),
    to: z.number({ error: "Enter the last number" }).int().min(0).max(99999),
    digits: z.number().int().min(1).max(5).default(1), // 2 → "01", 3 → "001"
    unitType: unitFields.unitType,
    purpose: unitFields.purpose,
    floor: floorField.optional(),
    block: unitFields.block,
    area: areaField.optional(),
    bedrooms: unitFields.bedrooms,
    bathrooms: unitFields.bathrooms,
    price: priceField.optional(),
    priceOnRequest: z.boolean().optional(),
    isNegotiable: z.boolean().optional(),
    installmentAvailable: z.boolean().optional(),
    installmentNote: unitFields.installmentNote,
    features: featuresField.optional(),
    description: unitFields.description.optional(),
  })
  .strict()
  .refine((d) => d.to >= d.from, { message: "The last number must be the same as or after the first", path: ["to"] })
  .refine((d) => d.to - d.from + 1 <= MAX_BULK_UNITS, { message: `At most ${MAX_BULK_UNITS} units at once`, path: ["to"] })
  .refine((d) => !d.prefix || /^[\w\- ]+$/.test(d.prefix), { message: "Use letters, numbers, - or spaces", path: ["prefix"] });

export const UNIT_SORTS = ["unit", "price_asc", "price_desc", "size_asc", "size_desc", "newest"];

const unitFilterFields = {
  unitType: q(z.enum(UNIT_TYPES).optional()),
  floor: q(z.coerce.number().int().min(MIN_FLOOR).max(MAX_FLOOR).optional()),
  block: q(z.string().trim().max(60).optional()),
  purpose: q(z.enum(PURPOSES).optional()),
  availabilityStatus: q(z.enum(AVAILABILITY_STATUSES).optional()),
  minPrice: q(z.coerce.number().int().min(0).optional()),
  maxPrice: q(z.coerce.number().int().min(0).optional()),
  sort: q(z.enum(UNIT_SORTS).default("unit")),
  page: q(z.coerce.number().int().min(1).default(1)),
};

// GET /api/projects/:id/units and GET /api/units (staff)
export const listUnitsQuerySchema = z.object({
  ...unitFilterFields,
  search: q(z.string().trim().max(100).optional()), // unit number or EP code
  publicationStatus: q(z.enum(PUBLICATION_STATUSES).optional()),
  assignedAgent: q(z.union([objectIdField, z.literal("unassigned")]).optional()),
  limit: q(z.coerce.number().int().min(1).max(200).default(50)),
});

// ---------- Public (website) ----------

export const publicProjectsQuerySchema = z.object({
  city: q(z.string().trim().max(60).optional()),
  society: q(z.string().trim().max(60).optional()),
  status: q(z.enum(PROJECT_STATUSES).optional()),
  projectType: q(z.enum(PROJECT_TYPES).optional()),
  featured: q(z.enum(["true"]).optional()),
  page: q(z.coerce.number().int().min(1).default(1)),
  limit: q(z.coerce.number().int().min(1).max(24).default(12)),
});

export const publicUnitsQuerySchema = z.object({ ...unitFilterFields, limit: q(z.coerce.number().int().min(1).max(48).default(24)) });
