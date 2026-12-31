import AgencySettings from "../models/AgencySettings.js";
import Property from "../models/Property.js";
import Project from "../models/Project.js";
import AppError from "../utils/AppError.js";
import { DEFAULT_LOCATIONS, checkLocation } from "../config/locations.js";

// The agency's location list from the database.
// The first time, the starting list is saved (upsert), so the agency always has a list to edit.
export const getAgencyLocations = async (agencyId) => {
  const settings = await AgencySettings.findOneAndUpdate(
    { agencyId },
    { $setOnInsert: { agencyId, locations: DEFAULT_LOCATIONS } },
    { upsert: true, returnDocument: "after", lean: true }
  );
  return settings.locations;
};

// Throws 400 (with the field name, like any validation error) when a listing's
// location is not in the agency's list.
export const assertValidLocation = async (agencyId, location) => {
  if (!location) return;
  const problem = checkLocation(await getAgencyLocations(agencyId), location);
  if (problem) throw new AppError("Validation failed", 400, [problem]);
};

// Replace the whole list (Admin). Safety rule: every location that a listing already uses
// must still exist in the new list — otherwise those listings would point to nothing.
// Renaming counts as "remove the old name", so it's refused too while listings use it.
export const replaceAgencyLocations = async (agencyId, locations, userId) => {
  // $group: one row per different location used, with how many listings use it
  const group = (codeField) => [
    { $match: { agencyId } },
    {
      $group: {
        _id: { city: "$location.city", society: "$location.society", phase: "$location.phase", block: "$location.block" },
        count: { $sum: 1 },
        codes: { $push: codeField },
      },
    },
  ];
  // Listings AND projects (Module 9) use the location list
  const [listingPlaces, projectPlaces] = await Promise.all([Property.aggregate(group("$referenceCode")), Project.aggregate(group("$projectName"))]);
  const used = [...listingPlaces, ...projectPlaces];

  const broken = used.filter((u) => checkLocation(locations, u._id));
  if (broken.length > 0) {
    throw new AppError(
      "Some places you removed or renamed are still used by listings. Move those listings to another place first, then try again.",
      409,
      broken.map(({ _id, count, codes }) => ({
        field: "locations",
        message: `${[_id.city, _id.society, _id.phase, _id.block].filter(Boolean).join(", ")} — used by ${count} listing${
          count === 1 ? "" : "s"
        } (${codes.slice(0, 5).join(", ")}${count > 5 ? ", …" : ""})`,
      }))
    );
  }

  const settings = await AgencySettings.findOneAndUpdate(
    { agencyId },
    { $set: { locations, updatedBy: userId } },
    { upsert: true, returnDocument: "after", runValidators: true, lean: true }
  );
  return settings.locations;
};
