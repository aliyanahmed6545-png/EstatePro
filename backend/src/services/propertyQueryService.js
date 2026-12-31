import mongoose from "mongoose";
import { containsRegex } from "../utils/regex.js";
import { AREA_UNITS } from "../utils/area.js";
import { PLOT_TYPES } from "../models/Property.js";

// Builds a MongoDB filter from query parameters that were ALREADY validated by Zod.
// Safety rules:
//  - We never pass req.query straight into find(). A raw query like ?price[$gt]=0 could
//    otherwise inject MongoDB operators. We copy only the fields we know, one by one.
//  - The agency filter comes from the server (`base`), never from the query string.
export const buildPropertyFilter = (base, query) => {
  const filter = { ...base };

  // kind first; an exact propertyType (if also sent) is more specific and wins
  if (query.kind === "plot") filter.propertyType = { $in: PLOT_TYPES };
  if (query.kind === "building") filter.propertyType = { $nin: PLOT_TYPES };
  if (query.propertyType) filter.propertyType = query.propertyType;

  // Module 4 plot filters (only "true" is accepted for the yes/no ones: "show corner plots")
  if (query.plotCategory) filter["plotDetails.plotCategory"] = query.plotCategory;
  if (query.isCorner) filter["plotDetails.isCorner"] = true;
  if (query.isParkFacing) filter["plotDetails.isParkFacing"] = true;
  if (query.isMainRoadFacing) filter["plotDetails.isMainRoadFacing"] = true;
  if (query.possession) filter["plotDetails.possession"] = query.possession;
  if (query.developmentStatus) filter["plotDetails.developmentStatus"] = query.developmentStatus;
  if (query.purpose) filter.purpose = query.purpose;
  if (query.city) filter["location.city"] = query.city;
  if (query.society) filter["location.society"] = query.society;
  if (query.phase) filter["location.phase"] = query.phase;
  if (query.block) filter["location.block"] = query.block;
  if (query.availabilityStatus) filter.availabilityStatus = query.availabilityStatus;
  if (query.publicationStatus) filter.publicationStatus = query.publicationStatus;
  if (query.isFeatured) filter.isFeatured = query.isFeatured === "true";
  if (query.featured) filter.isFeatured = true;

  if (query.assignedAgent === "unassigned") filter.assignedAgent = null;
  else if (query.assignedAgent) filter.assignedAgent = new mongoose.Types.ObjectId(query.assignedAgent);

  // Price range: { price: { $gte: min, $lte: max } }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
  }

  // Size range, entered in any unit (e.g. 5–10 marla), compared in sq ft
  if (query.minArea !== undefined || query.maxArea !== undefined) {
    const perUnit = AREA_UNITS[query.areaUnit ?? "marla"];
    filter.areaSqft = {};
    if (query.minArea !== undefined) filter.areaSqft.$gte = Math.floor(query.minArea * perUnit);
    if (query.maxArea !== undefined) filter.areaSqft.$lte = Math.ceil(query.maxArea * perUnit);
  }

  if (query.minBedrooms !== undefined) filter.bedrooms = { $gte: query.minBedrooms };

  // Search in the title and the reference code ("1042" finds EP-1042)
  if (query.search) {
    const pattern = containsRegex(query.search);
    filter.$or = [{ title: pattern }, { referenceCode: pattern }];
  }

  return filter;
};

// Sort options → MongoDB sort objects. _id is the tie-breaker so pages never repeat or skip items.
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  updated: { updatedAt: -1, _id: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
  size_asc: { areaSqft: 1, _id: 1 },
  size_desc: { areaSqft: -1, _id: -1 },
};

export const sortFor = (key) => SORTS[key] ?? SORTS.newest;

// { page: 2, limit: 20 } → skip 20, return 20, plus the numbers the frontend needs
export const pageInfo = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
