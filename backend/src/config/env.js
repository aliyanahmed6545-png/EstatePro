import dotenv from "dotenv";

// Load backend/.env into process.env. Any file that needs a setting imports `env`
// from here, so .env is always loaded first, whatever the import order.
dotenv.config({ quiet: true });

// PORT is optional: Vercel runs the API as a serverless function and never calls app.listen().
const REQUIRED = ["NODE_ENV", "CLIENT_URL", "MONGO_URI", "JWT_SECRET", "AGENCY_SLUG"];
const NODE_ENVS = ["development", "production", "test"];

const problems = [];

const missing = REQUIRED.filter((key) => !process.env[key]?.trim());
if (missing.length > 0) {
  problems.push(`Missing: ${missing.join(", ")}`);
}

const port = Number(process.env.PORT || 5000);
if (process.env.PORT && (!Number.isInteger(port) || port < 1 || port > 65535)) {
  problems.push("PORT must be a whole number between 1 and 65535");
}

if (process.env.NODE_ENV && !NODE_ENVS.includes(process.env.NODE_ENV)) {
  problems.push(`NODE_ENV must be one of: ${NODE_ENVS.join(", ")}`);
}

if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  problems.push("JWT_SECRET must be at least 32 characters long");
}

// Optional: how many days a login lasts (default 7)
const jwtExpiresDays = Number(process.env.JWT_EXPIRES_DAYS || 7);
if (!Number.isInteger(jwtExpiresDays) || jwtExpiresDays < 1 || jwtExpiresDays > 30) {
  problems.push("JWT_EXPIRES_DAYS must be a whole number from 1 to 30");
}

// Optional: how many website inquiries one IP address may send per 15 minutes (default 5)
const inquiryRateLimit = Number(process.env.INQUIRY_RATE_LIMIT || 5);
if (!Number.isInteger(inquiryRateLimit) || inquiryRateLimit < 1 || inquiryRateLimit > 1000) {
  problems.push("INQUIRY_RATE_LIMIT must be a whole number from 1 to 1000");
}

if (process.env.AGENCY_SLUG &&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(process.env.AGENCY_SLUG)) {
  problems.push("AGENCY_SLUG may contain only lowercase letters, numbers and hyphens (e.g. estatepro)");
}

// Cloudinary is optional at startup (the app runs without photos), but it's all or nothing:
// filling only some of the three values is almost always a mistake.
const CLOUDINARY_KEYS = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const cloudinaryFilled = CLOUDINARY_KEYS.filter((key) => process.env[key]?.trim());
if (cloudinaryFilled.length > 0 && cloudinaryFilled.length < CLOUDINARY_KEYS.length) {
  const empty = CLOUDINARY_KEYS.filter((key) => !process.env[key]?.trim());
  problems.push(`Cloudinary settings incomplete, still empty: ${empty.join(", ")}`);
}
const cloudinaryConfigured = cloudinaryFilled.length === CLOUDINARY_KEYS.length;

if (problems.length > 0) {
  console.error("\nInvalid environment configuration (backend/.env):");
  problems.forEach((problem) => console.error(`  - ${problem}`));
  console.error("Copy backend/.env.example to backend/.env and fill in every value.\n");
  process.exit(1);
}

// One frozen object with clean, typed values. Code uses env.port, not process.env.PORT.
export const env = Object.freeze({
  port,
  nodeEnv: process.env.NODE_ENV,
  isProduction: process.env.NODE_ENV === "production",
  // CLIENT_URL may hold several addresses separated by commas
  clientUrls: process.env.CLIENT_URL.split(",")
    .map((url) => url.trim())
    .filter(Boolean),
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresDays,
  inquiryRateLimit,
  // The one agency this deployment serves. Login and public pages look it up by this slug.
  agencySlug: process.env.AGENCY_SLUG,
  cloudinary: Object.freeze({
    isConfigured: cloudinaryConfigured,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
    apiKey: process.env.CLOUDINARY_API_KEY?.trim(),
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim(),
  }),
});

if (!cloudinaryConfigured && process.env.NODE_ENV !== "test") {
  console.warn("Cloudinary is not configured yet: photo uploads will be unavailable until the CLOUDINARY_* values in .env are filled in.");
}
