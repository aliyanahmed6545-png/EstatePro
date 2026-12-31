import Property from "../models/Property.js";
import Lead from "../models/Lead.js";
import Appointment from "../models/Appointment.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { nextReferenceCode } from "../services/referenceCodeService.js";
import { deleteImage } from "../services/imageService.js";
import { assertValidLocation } from "../services/locationService.js";
import { makeListingSlug } from "../utils/slugify.js";
import { buildPropertyFilter, sortFor, pageInfo } from "../services/propertyQueryService.js";
import { AGENT_EDITABLE_FIELDS } from "../validators/propertyValidators.js";
import { isValidId } from "../validators/userValidators.js";
import { resolveActiveAgent } from "../services/agentService.js";

// ---------- Helpers ----------

// Which properties may this user see at all?
//   Admin → every property of their agency
//   Agent → only properties assigned to them (in their agency)
const accessScope = (req) =>
  req.user.role === "agent"
    ? { agencyId: req.agencyId, assignedAgent: req.user._id }
    : { agencyId: req.agencyId };

// Load one property the caller may access, or answer 404.
// 404 (not 403) for an Agent asking for someone else's property: it doesn't even confirm it exists.
export const findAccessibleProperty = async (req, { withOwner = false } = {}) => {
  if (!isValidId(req.params.id)) throw new AppError("Property not found", 404);

  const query = Property.findOne({ _id: req.params.id, ...accessScope(req) });
  if (withOwner) query.select("+ownerDetails");

  const property = await query;
  if (!property) throw new AppError("Property not found", 404);
  return property;
};

// assignedAgent must be an ACTIVE user with role "agent" in the SAME agency (shared with Module 5)
const resolveAgent = (agentId, agencyId) => resolveActiveAgent(agentId, agencyId);

// A published listing must stay publishable after any change
const assertStillPublishable = (property) => {
  if (property.publicationStatus !== "published") return;
  const problems = property.publishProblems();
  if (problems.length > 0) {
    throw new AppError(
      "This change would leave a published listing incomplete. Fix it, or unpublish the listing first.",
      409,
      problems.map((message) => ({ field: "publication", message }))
    );
  }
};

// Full details for staff, with names instead of bare ids
const loadForStaff = (id) =>
  Property.findById(id)
    .select("+ownerDetails")
    .populate("assignedAgent", "name email phone isActive")
    .populate("createdBy", "name")
    .populate("updatedBy", "name");

// ---------- Endpoints ----------

// GET /api/properties?search=&propertyType=&purpose=&city=&society=&minPrice=&maxPrice=
//                     &availabilityStatus=&publicationStatus=&assignedAgent=&isFeatured=&sort=&page=&limit=
export const listProperties = asyncHandler(async (req, res) => {
  const query = req.validatedQuery;

  // Agents can't widen their scope with ?assignedAgent=someone-else: accessScope is applied last
  const filter = { ...buildPropertyFilter({}, query), ...accessScope(req) };

  const [properties, total] = await Promise.all([
    Property.find(filter) // ownerDetails is excluded automatically (select: false)
      .sort(sortFor(query.sort))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate("assignedAgent", "name"),
    Property.countDocuments(filter),
  ]);

  res.json({ success: true, properties, pagination: pageInfo(query.page, query.limit, total) });
});

// GET /api/properties/:id — full details incl. private owner details (Admin or assigned Agent)
export const getProperty = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req);
  res.json({ success: true, property: await loadForStaff(property._id) });
});

// POST /api/properties (Admin)
export const createProperty = asyncHandler(async (req, res) => {
  const { assignedAgent, ...fields } = req.body;
  await assertValidLocation(req.agencyId, fields.location);
  const agentId = await resolveAgent(assignedAgent, req.agencyId);

  // Server-generated identity: reference code from the atomic counter, slug from title + code
  const referenceCode = await nextReferenceCode(req.agencyId);

  const property = await Property.create({
    ...fields,
    agencyId: req.agencyId, // from the logged-in Admin, never from the body
    referenceCode,
    slug: makeListingSlug(fields.title, referenceCode),
    assignedAgent: agentId,
    publicationStatus: "draft", // always starts as a draft; publishing has its own endpoint and checks
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  res.status(201).json({ success: true, property: await loadForStaff(property._id) });
});

// Agents may only send the fields of decision 1. Anything else is refused clearly (403),
// so a hacked or outdated frontend can't silently change the price or title.
export const rejectAgentOnlyFields = (req, res, next) => {
  if (req.user.role !== "agent") return next();
  const forbidden = Object.keys(req.body ?? {}).filter((key) => !AGENT_EDITABLE_FIELDS.includes(key));
  if (forbidden.length > 0) {
    return next(new AppError(`Agents can't change: ${forbidden.join(", ")}`, 403));
  }
  next();
};

// PATCH /api/properties/:id — Admin: any editable field; Agent: decision-1 fields on own listings
export const updateProperty = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req, { withOwner: true });
  await assertValidLocation(req.agencyId, req.body.location); // only when the location is being changed

  for (const [key, value] of Object.entries(req.body)) {
    // null clears optional objects (area, ownerDetails, plotDetails); other values replace the old ones
    property.set(key, value === null && ["area", "ownerDetails", "plotDetails"].includes(key) ? undefined : value);
  }
  property.updatedBy = req.user._id;

  await property.validate(); // runs the automatic values (areaSqft, cover) before the check below
  assertStillPublishable(property);
  await property.save();

  res.json({ success: true, property: await loadForStaff(property._id) });
});

// PATCH /api/properties/:id/publication (Admin)   { publicationStatus?, isFeatured? }
export const updatePublication = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req);
  const { publicationStatus, isFeatured } = req.body;

  if (publicationStatus === "published" && property.publicationStatus !== "published") {
    const problems = property.publishProblems(); // decision 5
    if (problems.length > 0) {
      throw new AppError(
        "This property can't be published yet",
        409,
        problems.map((message) => ({ field: "publication", message }))
      );
    }
    property.publishedAt ??= new Date(); // first publication only
  }

  if (publicationStatus !== undefined) property.publicationStatus = publicationStatus;
  if (isFeatured !== undefined) property.isFeatured = isFeatured;
  property.updatedBy = req.user._id;
  await property.save();

  res.json({ success: true, property: await loadForStaff(property._id) });
});

// PATCH /api/properties/:id/assign (Admin)   { assignedAgent: "<userId>" | null }
export const assignAgent = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req);

  property.assignedAgent = await resolveAgent(req.body.assignedAgent, req.agencyId);
  property.updatedBy = req.user._id;
  await property.save();

  res.json({ success: true, property: await loadForStaff(property._id) });
});

// PATCH /api/properties/bulk-assign (Admin)   { propertyIds: [...], assignedAgent: "<userId>" | null }
// Module 5: one updateMany instead of N separate saves. All ids must belong to THIS agency,
// otherwise nothing changes (all-or-nothing, so the Admin is never left guessing).
export const bulkAssign = asyncHandler(async (req, res) => {
  const { propertyIds, assignedAgent } = req.body;
  const agentId = await resolveAgent(assignedAgent, req.agencyId);

  const filter = { _id: { $in: propertyIds }, agencyId: req.agencyId };
  const found = await Property.countDocuments(filter);
  if (found !== propertyIds.length) {
    throw new AppError(`${propertyIds.length - found} of the chosen listings were not found`, 404);
  }

  const result = await Property.updateMany(filter, { $set: { assignedAgent: agentId, updatedBy: req.user._id } });
  res.json({ success: true, matched: result.matchedCount, modified: result.modifiedCount, assignedAgent: agentId });
});

// DELETE /api/properties/:id (Admin) — permanently removes the listing and its photos.
// Archiving is still the normal way; deleting is for mistakes and old listings.
// A listing that is LIVE on the website can't be deleted: unpublish or archive it first,
// so customers' links never break without warning.
// Module 6: a listing that customers asked about (has leads) can't be deleted either:
// those leads would lose their link. Archive it instead.
export const deleteProperty = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req);

  if (property.publicationStatus === "published") {
    throw new AppError("This listing is live on the website. Unpublish or archive it first, then delete it.", 409);
  }
  const [leads, visits] = await Promise.all([
    Lead.countDocuments({ agencyId: req.agencyId, $or: [{ propertyId: property._id }, { createdListingId: property._id }] }),
    Appointment.countDocuments({ agencyId: req.agencyId, propertyId: property._id }), // Module 7
  ]);
  if (visits > 0 && leads === 0) {
    throw new AppError(`${visits} visit${visits === 1 ? " is" : "s are"} linked to this listing, so it can't be deleted. Archive it instead.`, 409);
  }
  if (leads > 0) {
    throw new AppError(
      `${leads} lead${leads === 1 ? " is" : "s are"} linked to this listing, so it can't be deleted. Archive it instead.`,
      409
    );
  }

  await Property.deleteOne({ _id: property._id });
  await Promise.all(property.images.map((image) => deleteImage(image.publicId)));

  res.json({ success: true, message: `${property.referenceCode} was deleted` });
});
