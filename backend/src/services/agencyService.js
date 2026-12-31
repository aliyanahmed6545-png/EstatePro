import Agency from "../models/Agency.js";
import AppError from "../utils/AppError.js";
import { env } from "../config/env.js";

// Phase 1: one agency per deployment, chosen by AGENCY_SLUG in .env (a trusted server value).
// Used where no user is logged in yet: login and, later, the public website.
export const getCurrentAgency = async () => {
  const agency = await Agency.findOne({ slug: env.agencySlug, isActive: true });

  if (!agency) {
    // A server setup problem, not the visitor's fault. Details go to the server log only.
    console.error(`No active agency found for AGENCY_SLUG="${env.agencySlug}". Did you run "npm run seed"?`);
    throw new AppError("The service is not available right now", 503);
  }

  return agency;
};
