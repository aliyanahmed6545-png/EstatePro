import { z } from "zod";
import { USER_ROLES } from "../models/User.js";
import { emailField, nameField, phoneField, newPasswordField } from "./authValidators.js";

const roleField = z.enum(USER_ROLES, { error: "Role must be admin or agent" });

// POST /api/users — Admin creates a user and sets a first password to share with them
export const createUserSchema = z.object({
  name: nameField,
  email: emailField,
  phone: phoneField,
  role: roleField,
  password: newPasswordField,
});

// PATCH /api/users/:id — only the fields sent are changed
export const updateUserSchema = z
  .object({
    name: nameField.optional(),
    email: emailField.optional(),
    phone: phoneField,
    role: roleField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "Nothing to update" });

// PATCH /api/users/:id/status
export const updateStatusSchema = z.object({
  isActive: z.boolean({ error: "isActive must be true or false" }),
  // Module 5: when deactivating an agent with listings — "<agentId>" takes them over, null = unassigned
  reassignTo: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id").nullable().optional(),
});

// GET /api/users?search=&role=&status=&page=&limit=
// Query values always arrive as text, so numbers are converted ("coerced").
export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: roleField.optional(),
  status: z.enum(["active", "inactive"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Checks the :id in the URL looks like a MongoDB id (24 hexadecimal characters)
export const isValidId = (id) => /^[a-f\d]{24}$/i.test(id);
