import { z } from "zod";
import { normalizePhone } from "./phone.js";

// Frontend form rules. They mirror the backend validators so users see mistakes
// instantly, but the BACKEND rules are the real protection (frontend checks can be skipped).

export const emailField = z
  .string()
  .trim()
  .min(1, "Email is required")
  .pipe(z.email("Enter a valid email address"));

export const nameField = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must be at most 100 characters");

// Optional: empty is fine, otherwise it must be a valid Pakistani number
export const phoneField = z
  .string()
  .trim()
  .refine((value) => value === "" || normalizePhone(value) !== null, {
    message: "Enter a valid phone number, e.g. 0300 1234567",
  });

export const newPasswordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/\d/, "Password must contain at least one number");

export const roleField = z.enum(["admin", "agent"], { error: "Choose a role" });
