import { z } from "zod";
import { CONSTRUCTION_SERVICES } from "../models/Lead.js";
import { PUBLICATION_STATUSES } from "../models/Property.js";
import { IMAGE_LABELS } from "../models/ConstructionPortfolio.js";
import { optionalText, areaField, q } from "./propertyValidators.js";

const notEmpty = (d) => Object.keys(d).length > 0;
const thisYear = new Date().getFullYear();

const portfolioFields = {
  title: z.string({ error: "Title is required" }).trim().min(3, "At least 3 characters").max(120),
  serviceType: z.enum(CONSTRUCTION_SERVICES, { error: "Choose a service" }),
  builtBy: optionalText(100), // empty → the agency's name (set by the server)
  location: z.object({ city: optionalText(60), society: optionalText(60), block: optionalText(60) }).strict(),
  completionYear: z.number({ error: "Year must be a number" }).int().min(1950, "Too early").max(thisYear + 1, "Can't be in the future").nullable(),
  plotSize: areaField.nullable(),
  description: z.string().trim().max(5000),
};

// POST /api/portfolio
export const createPortfolioSchema = z.object(portfolioFields).partial().required({ title: true, serviceType: true }).strict();

// PATCH /api/portfolio/:id
export const updatePortfolioSchema = z.object(portfolioFields).partial().strict().refine(notEmpty, { message: "Nothing to update" });

// PATCH /api/portfolio/:id/publication
export const portfolioPublicationSchema = z
  .object({
    publicationStatus: z.enum(PUBLICATION_STATUSES, { error: "Choose draft, published or archived" }).optional(),
    isFeatured: z.boolean().optional(),
  })
  .strict()
  .refine(notEmpty, { message: "Nothing to update" });

// PATCH /api/portfolio/:id/images/:imageId   { label: "before" | "after" | "other" }
export const imageLabelSchema = z.object({ label: z.enum(IMAGE_LABELS, { error: "Choose before, after or other" }) }).strict();

// GET /api/portfolio
export const listPortfolioQuerySchema = z.object({
  search: q(z.string().trim().max(100).optional()),
  serviceType: q(z.enum(CONSTRUCTION_SERVICES).optional()),
  publicationStatus: q(z.enum(PUBLICATION_STATUSES).optional()),
  page: q(z.coerce.number().int().min(1).default(1)),
  limit: q(z.coerce.number().int().min(1).max(50).default(20)),
});

// GET /api/public/portfolio
export const publicPortfolioQuerySchema = z.object({
  serviceType: q(z.enum(CONSTRUCTION_SERVICES).optional()),
  featured: q(z.enum(["true"]).optional()),
  page: q(z.coerce.number().int().min(1).default(1)),
  limit: q(z.coerce.number().int().min(1).max(24).default(12)),
});
