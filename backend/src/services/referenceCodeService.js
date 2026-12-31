import Agency from "../models/Agency.js";
import Counter from "../models/Counter.js";
import AppError from "../utils/AppError.js";

// ONE sequence for every listing type: properties (Module 3), standalone plots (Module 4)
// and project units (Module 9). A customer quoting "EP-1042" then always means exactly one listing.
const LISTING_SEQUENCE = "listing";

// Codes start at 1001 (seq 1 → 1001), so they always have at least 4 digits.
const FIRST_NUMBER = 1000;

// Module 9 bulk add: reserve `count` codes in ONE atomic step ($inc by count) and return them all.
// Two Admins adding units at the same moment can never receive the same numbers.
export const nextReferenceCodes = async (agencyId, count) => {
  const agency = await Agency.findById(agencyId).select("referencePrefix");
  if (!agency) throw new AppError("Agency not found", 404);
  const counter = await Counter.findOneAndUpdate(
    { agencyId, name: LISTING_SEQUENCE },
    { $inc: { seq: count } },
    { upsert: true, returnDocument: "after" }
  );
  const first = counter.seq - count + 1; // the counter now points at the LAST reserved number
  return Array.from({ length: count }, (_, i) => `${agency.referencePrefix}-${FIRST_NUMBER + first + i}`);
};

// Returns the next free code for this agency, e.g. "EP-1001", "EP-1002", ...
export const nextReferenceCode = async (agencyId) => {
  const agency = await Agency.findById(agencyId).select("referencePrefix");
  if (!agency) throw new AppError("Agency not found", 404);

  // Atomic: find the counter and add 1 in a single database operation.
  // upsert: create the counter the first time; returnDocument "after": return the value AFTER adding 1.
  const counter = await Counter.findOneAndUpdate(
    { agencyId, name: LISTING_SEQUENCE },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );

  return `${agency.referencePrefix}-${FIRST_NUMBER + counter.seq}`;
};
