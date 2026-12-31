import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

// Login: at most 5 FAILED attempts per 15 minutes from one IP address.
// Successful logins don't count, so staff sharing an office connection aren't blocked.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8", // tells the client how long to wait
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again in 15 minutes.",
  },
});

// Module 6: website forms (inquiries, listing requests). Much stricter than reads:
// a real customer sends one or two messages, a spam script sends hundreds.
// Every request counts (even failed ones), so a bot can't keep guessing.
export const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.inquiryRateLimit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "You have sent several messages already. Please wait 15 minutes, or call or WhatsApp us.",
  },
});

// Public website reads (listings, details): generous for real visitors,
// but stops a script from copying the whole database at full speed.
export const publicReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please wait a few minutes and try again.",
  },
});
