import Property, { PLOT_TYPES } from "../models/Property.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { buildPropertyFilter, sortFor, pageInfo } from "../services/propertyQueryService.js";
import { getAgencyLocations } from "../services/locationService.js";

// The public website has no login, so the agency comes from the server's own configuration
// (one agency per deployment in Phase 1) — never from the request.

// Only these fields of the assigned agent are public
const AGENT_PUBLIC_FIELDS = "name avatar.url agentProfile.slug agentProfile.publicationStatus";

// ---------- Allowlist mapping (DTO = "data transfer object") ----------
// We build a NEW object and copy only safe fields by name. Anything not listed here
// (ownerDetails, createdBy, Cloudinary publicIds, agencyId, ...) can never reach the website,
// even if someone adds a new private field to the model later.

const publicImage = (img) => ({ url: img.url, isCover: img.isCover, width: img.width, height: img.height });

const publicAgent = (agent) =>
  agent && agent.isActive !== false
    ? {
        name: agent.name,
        avatarUrl: agent.avatar?.url ?? null,
        // link to /agents/<slug> only when the agent's public profile is published (Module 5)
        slug: agent.agentProfile?.publicationStatus === "published" ? agent.agentProfile.slug : null,
      }
    : null;

export const toPublicCard = (p) => {
  const cover = p.images.find((img) => img.isCover) ?? p.images[0];
  return {
    referenceCode: p.referenceCode,
    slug: p.slug,
    title: p.title,
    propertyType: p.propertyType,
    purpose: p.purpose,
    location: {
      city: p.location.city,
      society: p.location.society,
      phase: p.location.phase ?? null,
      block: p.location.block ?? null,
    },
    price: p.priceOnRequest ? null : p.price,
    priceOnRequest: p.priceOnRequest,
    isNegotiable: p.isNegotiable,
    area: p.area?.value ? { value: p.area.value, unit: p.area.unit } : null,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    plotDetails: p.plotDetails
      ? {
          plotCategory: p.plotDetails.plotCategory,
          plotNumber: p.plotDetails.plotNumber ?? null,
          streetNumber: p.plotDetails.streetNumber ?? null,
          isCorner: p.plotDetails.isCorner,
          isParkFacing: p.plotDetails.isParkFacing,
          isMainRoadFacing: p.plotDetails.isMainRoadFacing,
          possession: p.plotDetails.possession,
          developmentStatus: p.plotDetails.developmentStatus,
        }
      : null,
    availabilityStatus: p.availabilityStatus,
    isFeatured: p.isFeatured,
    coverImage: cover ? publicImage(cover) : null,
    imageCount: p.images.length,
    publishedAt: p.publishedAt,
  };
};

const toPublicDetail = (p) => ({
  ...toPublicCard(p),
  description: p.description,
  location: {
    ...toPublicCard(p).location,
    address: p.location.address ?? null,
    mapUrl: p.location.mapUrl ?? null,
  },
  floors: p.floors,
  furnished: p.furnished,
  features: p.features,
  images: p.images.map(publicImage),
  agent: publicAgent(p.assignedAgent),
  updatedAt: p.updatedAt,
});

// ---------- Endpoints ----------

// GET /api/public/properties — published listings only, with website filters (?kind=plot|building)
// GET /api/public/plots      — the same, always kind=plot (Module 4)
const listPublic = (forcedKind) =>
  asyncHandler(async (req, res) => {
    const agency = await getCurrentAgency();
    const query = { ...req.validatedQuery };
    if (forcedKind) {
      query.kind = forcedKind;
      if (query.propertyType && !PLOT_TYPES.includes(query.propertyType)) delete query.propertyType; // /plots shows plots only
    }

    // publicationStatus is set by the server AFTER the query filters, so it can't be overridden
    const filter = { ...buildPropertyFilter({}, query), agencyId: agency._id, publicationStatus: "published" };

    const [properties, total] = await Promise.all([
      Property.find(filter)
        .sort(sortFor(query.sort))
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      Property.countDocuments(filter),
    ]);

    res.json({
      success: true,
      properties: properties.map(toPublicCard),
      pagination: pageInfo(query.page, query.limit, total),
    });
  });

export const listPublicProperties = listPublic(null);
export const listPublicPlots = listPublic("plot");

// GET /api/public/properties/:slug — any published listing
// GET /api/public/plots/:slug      — published PLOTS only (a house slug answers 404 here)
const getPublic = (onlyPlots) =>
  asyncHandler(async (req, res) => {
    const agency = await getCurrentAgency();
    const slug = String(req.params.slug).toLowerCase();
    if (!/^[a-z0-9-]{1,200}$/.test(slug)) throw new AppError("Property not found", 404);

    const filter = { agencyId: agency._id, slug, publicationStatus: "published" };
    if (onlyPlots) filter.propertyType = { $in: PLOT_TYPES };

    const property = await Property.findOne(filter).populate("assignedAgent", `${AGENT_PUBLIC_FIELDS} isActive`).lean();

    // Drafts and archived listings answer exactly like a wrong address: 404
    if (!property) throw new AppError(onlyPlots ? "Plot not found" : "Property not found", 404);

    res.json({ success: true, property: toPublicDetail(property) });
  });

export const getPublicProperty = getPublic(false);
export const getPublicPlot = getPublic(true);

// GET /api/public/locations — the same list the dashboard uses, for website filters
export const getPublicLocations = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  res.json({ success: true, locations: await getAgencyLocations(agency._id) });
});
