import { z } from "zod";
import { normalizePhone } from "../utils/phone.js";

// ---------- Reusable field rules (also used by userValidators.js) ----------

// Trim spaces, lowercase, then check the format
export const emailField = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address").max(254));

export const nameField = z
  .string({ error: "Name is required" })
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must be at most 100 characters");

// Optional phone. "" or null clears it. Any accepted format is stored as 923001234567.
export const phoneField = z
  .union([z.string().trim().max(20), z.null()])
  .refine((value) => !value || normalizePhone(value) !== null, {
    message: "Enter a valid Pakistani phone number, e.g. 0300 1234567",
  })
  .transform((value) => (value ? normalizePhone(value) : null))
  .optional();

// Rules for any NEW password (login only checks that a password was typed)
export const newPasswordField = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/\d/, "Password must contain at least one number");

// ---------- Request schemas ----------

// POST /api/auth/login
export const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(128),
  // "Keep me signed in": true → cookie lasts JWT_EXPIRES_DAYS; false → removed when the browser closes
  rememberMe: z.boolean().default(true),
});

// PATCH /api/auth/me — users may change only their own name and phone here.
// Role and status are Admin-controlled (PATCH /api/users/:id). An Admin changes their own
// email through PATCH /api/auth/me/email, which asks for the current password.
export const updateMeSchema = z
  .object({
    name: nameField.optional(),
    phone: phoneField,
  })
  .refine((data) => Object.keys(data).length > 0, { message: "Nothing to update" });

// PATCH /api/auth/me/email (Admin only) — the current password proves it's really the owner
export const changeEmailSchema = z.object({
  newEmail: emailField,
  currentPassword: z.string({ error: "Current password is required" }).min(1, "Current password is required").max(128),
});

// PATCH /api/auth/me/password
export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: "Current password is required" }).min(1, "Current password is required"),
    newPassword: newPasswordField,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from the current password",
    path: ["newPassword"],
  });
