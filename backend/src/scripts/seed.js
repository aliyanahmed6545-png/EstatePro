// One-time setup: creates the agency and its first Admin from values in .env.
// Run with: npm run seed
// Safe to run again: anything that already exists is left unchanged.
import mongoose from "mongoose";
import { env } from "../config/env.js";
import connectDB from "../config/db.js";
import Agency from "../models/Agency.js";
import User from "../models/User.js";

const fail = (message) => {
  console.error(`Seed stopped: ${message}`);
  process.exit(1);
};

const agencyName = process.env.AGENCY_NAME?.trim();
const adminName = process.env.SEED_ADMIN_NAME?.trim();
const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD;

if (!agencyName) fail("AGENCY_NAME is empty in .env");
if (!adminName) fail("SEED_ADMIN_NAME is empty in .env");
if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
  fail("SEED_ADMIN_EMAIL is missing or not a valid email");
}
if (!adminPassword || adminPassword.length < 8) {
  fail("SEED_ADMIN_PASSWORD must be at least 8 characters");
}

const seed = async () => {
  await connectDB();

  // Make sure the unique indexes exist before inserting, so duplicates are impossible
  await Agency.init();
  await User.init();

  // 1. The agency
  let agency = await Agency.findOne({ slug: env.agencySlug });
  if (agency) {
    console.log(`Agency already exists: ${agency.name} (${agency.slug})`);
  } else {
    agency = await Agency.create({ name: agencyName, slug: env.agencySlug });
    console.log(`Agency created: ${agency.name} (${agency.slug})`);
  }

  // 2. The first Admin of that agency
  const existing = await User.findOne({ agencyId: agency._id, email: adminEmail });
  if (existing) {
    console.log(`Admin already exists: ${existing.email}. Nothing changed (password not reset).`);
  } else {
    const admin = await User.create({
      agencyId: agency._id,
      name: adminName,
      email: adminEmail,
      passwordHash: await User.hashPassword(adminPassword),
      role: "admin",
    });
    console.log(`Admin created: ${admin.name} <${admin.email}>`);
  }
};

try {
  await seed();
  console.log("Seed finished.");
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
