import { z } from "zod";
import { AGENT_PUBLICATION_STATUSES, MAX_SPECIALTIES, MAX_AREAS } from "../models/User.js";
import { emailField, nameField, phoneField, newPasswordField } from "./authValidators.js";
import { objectIdField } from "./propertyValidators.js";

// A list of short texts: trimmed, empty ones dropped, duplicates (any case) removed
const tagList = (maxItems, maxLength, label) =>
  z
    .array(z.string().trim().max(maxLength, `Each ${label} must be at most ${maxLength} characters`))
    .max(maxItems, `At most ${maxItems} ${label}s`)
    .transform((items) => {
      const seen = new Set();
      return items.filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
    });

const optionalText = (max) =>
  z
    .union([z.string().trim().max(max, `At most ${max} characters`), z.null()])
    .transform((v) => v || undefined) // "" or null clears it
    .optional();

// ---------- agentProfile fields, split by WHO may change them ----------

// The agent may edit these about themselves (field whitelisting for self-edit)
const selfEditableProfile = {
  bio: optionalText(1000),
  specialties: tagList(MAX_SPECIALTIES, 40, "specialty").optional(),
  areasCovered: tagList(MAX_AREAS, 60, "area").optional(),
  whatsappNumber: phoneField,
  showPhone: z.boolean().optional(),
  showEmail: z.boolean().optional(),
};

// The Admin may edit everything above, plus the job title and whether the profile is public
const adminEditableProfile = {
  ...selfEditableProfile,
  designation: optionalText(80),
  publicationStatus: z.enum(AGENT_PUBLICATION_STATUSES).optional(),
};

// .strict(): any OTHER key (role, isActive, agencyId, slug…) is an error, not silently ignored
const adminProfileSchema = z.object(adminEditableProfile).strict();

// POST /api/agents — role is always "agent" (set by the server, not accepted here)
export const createAgentSchema = z
  .object({
    name: nameField,
    email: emailField,
    phone: phoneField,
    password: newPasswordField,
    agentProfile: adminProfileSchema.optional(),
  })
  .strict();

// PATCH /api/agents/:id (Admin)
export const updateAgentSchema = z
  .object({
    name: nameField.optional(),
    email: emailField.optional(),
    phone: phoneField,
    agentProfile: adminProfileSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: "Nothing to update" });

// PATCH /api/agents/me (the agent themselves): profile only, never role/status/email/publication
export const updateMyAgentProfileSchema = z
  .object(selfEditableProfile)
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: "Nothing to update" });

// PATCH /api/agents/:id/status   { isActive, reassignTo? }
//   reassignTo: "<agentId>" = move their listings to that agent, null = leave them unassigned
export const agentStatusSchema = z
  .object({
    isActive: z.boolean({ error: "isActive must be true or false" }),
    reassignTo: objectIdField.nullable().optional(),
  })
  .strict();

// DELETE /api/agents/:id and /api/users/:id   ?reassignTo=<agentId> | unassigned
// (a DELETE request has no body, so the choice travels in the query string)
export const deleteUserQuerySchema = z.object({
  reassignTo: z
    .union([objectIdField, z.literal("unassigned")])
    .optional()
    .transform((v) => (v === "unassigned" ? null : v)),
});

// GET /api/agents?search=&status=&area=&publicationStatus=&page=&limit=
export const listAgentsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  area: z.string().trim().max(60).optional(),
  publicationStatus: z.enum(AGENT_PUBLICATION_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// GET /api/public/agents?area=&page=&limit=
export const publicAgentsQuerySchema = z.object({
  area: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

// PATCH /api/properties/bulk-assign   { propertyIds: [...], assignedAgent: id | null }
export const bulkAssignSchema = z
  .object({
    propertyIds: z
      .array(objectIdField)
      .min(1, "Choose at least one listing")
      .max(100, "At most 100 listings at once")
      .transform((ids) => [...new Set(ids)]),
    assignedAgent: objectIdField.nullable({ error: "Choose an agent, or null to unassign" }),
  })
  .strict();
