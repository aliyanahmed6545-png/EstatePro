import ProjectUnit, { MAX_UNIT_IMAGES } from "../models/ProjectUnit.js";
import Lead from "../models/Lead.js";
import Appointment from "../models/Appointment.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { toSqft } from "../utils/area.js";
import { makeListingSlug } from "../utils/slugify.js";
import { pageInfo } from "../services/propertyQueryService.js";
import { nextReferenceCode, nextReferenceCodes } from "../services/referenceCodeService.js";
import { resolveActiveAgent } from "../services/agentService.js";
import { unitImageFolder, deleteImage } from "../services/imageService.js";
import { AGENT_UNIT_FIELDS } from "../validators/projectValidators.js";
import {
  UNIT_TYPE_LABELS,
  findProject,
  findAccessibleUnit,
  loadUnitForStaff,
  unitScope,
  buildUnitFilter,
  UNIT_SORT,
  addGalleryImages,
  setGalleryCover,
  removeGalleryImage,
} from "../services/projectService.js";

const unitSlug = (project, unitType, unitNumber, code) => makeListingSlug(`${project.projectName} ${UNIT_TYPE_LABELS[unitType]} ${unitNumber}`, code);

const assertProjectOpen = (project) => {
  if (project.publicationStatus === "archived") throw new AppError("This project is archived. Move it back to draft first to add or publish units.", 409);
};

const duplicateNumber = (error) => error?.code === 11000 && /unitNumber/.test(error.message);

const assertStillPublishable = (unit) => {
  if (unit.publicationStatus !== "published") return;
  const problems = unit.publishProblems();
  if (problems.length) {
    throw new AppError("This change would leave a published unit incomplete. Fix it, or unpublish the unit first.", 409, problems.map((message) => ({ field: "publication", message })));
  }
};

// Same aggregation as the list, for the chips "Available 12 · Reserved 3 · Sold 25"
const availabilityCounts = async (filterWithoutAvailability) => {
  const rows = await ProjectUnit.aggregate([{ $match: filterWithoutAvailability }, { $group: { _id: "$availabilityStatus", count: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.count]));
};

const listWith = async (req, res, base) => {
  const query = req.validatedQuery;
  // The access scope is applied LAST: an Agent can't widen it with ?assignedAgent=
  const filter = { ...buildUnitFilter(query), ...base, ...unitScope(req) };
  const { availabilityStatus, ...withoutAvailability } = filter;
  const [units, total, counts] = await Promise.all([
    ProjectUnit.find(filter)
      .select("-description -features")
      .sort(UNIT_SORT[query.sort])
      .collation({ locale: "en", numericOrdering: true }) // "G-2" before "G-10"
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate("assignedAgent", "name")
      .populate("projectId", "projectName slug location.city location.society"),
    ProjectUnit.countDocuments(filter),
    availabilityCounts(withoutAvailability),
  ]);
  res.json({ success: true, units, availabilityCounts: counts, pagination: pageInfo(query.page, query.limit, total) });
};

// GET /api/projects/:id/units (Admin) — the units table of one project
export const listProjectUnits = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  await listWith(req, res, { projectId: project._id });
});

// GET /api/units — Admin: all units; Agent: "My units"
export const listUnits = asyncHandler(async (req, res) => listWith(req, res, {}));

// GET /api/units/:id
export const getUnit = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  res.json({ success: true, unit: await loadUnitForStaff(unit._id) });
});

// POST /api/projects/:id/units (Admin) — the project id comes from the URL and is checked against
// the Admin's agency, so a unit can never be attached to another agency's project.
export const createUnit = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  assertProjectOpen(project);
  const { assignedAgent, ...fields } = req.body;
  const agentId = await resolveActiveAgent(assignedAgent, req.agencyId);
  if (await ProjectUnit.exists({ agencyId: req.agencyId, projectId: project._id, unitNumber: fields.unitNumber })) {
    throw new AppError(`Unit ${fields.unitNumber} already exists in this project`, 409, [{ field: "unitNumber", message: "This unit number is already used" }]);
  }
  const referenceCode = await nextReferenceCode(req.agencyId);
  try {
    const unit = await ProjectUnit.create({
      ...fields,
      agencyId: req.agencyId,
      projectId: project._id,
      referenceCode,
      slug: unitSlug(project, fields.unitType, fields.unitNumber, referenceCode),
      assignedAgent: agentId,
      publicationStatus: "draft",
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });
    res.status(201).json({ success: true, unit: await loadUnitForStaff(unit._id) });
  } catch (error) {
    if (duplicateNumber(error)) throw new AppError(`Unit ${fields.unitNumber} already exists in this project`, 409);
    throw error;
  }
});

// POST /api/projects/:id/units/bulk (Admin)
// { prefix: "G-", from: 1, to: 20, digits: 2, unitType, purpose, floor, area, price, ... }
// 1. build the numbers G-01 … G-20   2. refuse if any already exists (nothing is created)
// 3. reserve 20 reference codes in one atomic step   4. insertMany: ONE database command for all units
export const bulkCreateUnits = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  assertProjectOpen(project);
  const { prefix, suffix, from, to, digits, ...shared } = req.body;
  const numbers = [];
  for (let n = from; n <= to; n++) numbers.push(`${prefix}${String(n).padStart(digits, "0")}${suffix}`);

  const taken = await ProjectUnit.find({ agencyId: req.agencyId, projectId: project._id, unitNumber: { $in: numbers } }).select("unitNumber");
  if (taken.length) {
    const list = taken.map((u) => u.unitNumber);
    throw new AppError(`${list.length} of these unit numbers already exist: ${list.slice(0, 10).join(", ")}${list.length > 10 ? ", …" : ""}`, 409, [{ field: "from", message: "Choose numbers that are not used yet" }]);
  }

  const codes = await nextReferenceCodes(req.agencyId, numbers.length);
  const now = new Date();
  const docs = numbers.map((unitNumber, i) => ({
    ...shared,
    agencyId: req.agencyId,
    projectId: project._id,
    unitNumber,
    referenceCode: codes[i],
    slug: unitSlug(project, shared.unitType, unitNumber, codes[i]),
    areaSqft: shared.area ? toSqft(shared.area) : null,
    publicationStatus: "draft", // check and publish them after editing
    createdBy: req.user._id,
    updatedBy: req.user._id,
    createdAt: now,
    updatedAt: now,
  }));

  try {
    // ordered: true → stops at the first problem; validation runs on every document first
    const created = await ProjectUnit.insertMany(docs, { ordered: true });
    res.status(201).json({ success: true, created: created.length, units: created.map((u) => ({ _id: u._id, unitNumber: u.unitNumber, referenceCode: u.referenceCode })) });
  } catch (error) {
    if (duplicateNumber(error)) throw new AppError("Another person added some of these units at the same moment. Refresh and try again.", 409);
    throw error;
  }
});

// Agents may send only availability and description (403 for anything else, like properties)
export const rejectAgentUnitFields = (req, res, next) => {
  if (req.user.role !== "agent") return next();
  const forbidden = Object.keys(req.body ?? {}).filter((key) => !AGENT_UNIT_FIELDS.includes(key));
  if (forbidden.length) return next(new AppError(`Agents can't change: ${forbidden.join(", ")}`, 403));
  next();
};

// PATCH /api/units/:id — Admin: any field; assigned Agent: availability and description
export const updateUnit = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  if (req.body.unitNumber && req.body.unitNumber !== unit.unitNumber) {
    if (await ProjectUnit.exists({ agencyId: req.agencyId, projectId: unit.projectId, unitNumber: req.body.unitNumber, _id: { $ne: unit._id } })) {
      throw new AppError(`Unit ${req.body.unitNumber} already exists in this project`, 409, [{ field: "unitNumber", message: "This unit number is already used" }]);
    }
  }
  for (const [key, value] of Object.entries(req.body)) unit.set(key, value === null && key === "area" ? undefined : value);
  unit.updatedBy = req.user._id;
  await unit.validate();
  assertStillPublishable(unit);
  await unit.save();
  res.json({ success: true, unit: await loadUnitForStaff(unit._id) });
});

// PATCH /api/units/:id/publication (Admin) — a unit can only go on the website inside a published project
export const updateUnitPublication = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  const { publicationStatus } = req.body;
  if (req.body.isFeatured !== undefined) throw new AppError("Units are not featured; feature the project instead", 400);
  if (publicationStatus === "published" && unit.publicationStatus !== "published") {
    const project = await findProject(req, unit.projectId);
    if (project.publicationStatus !== "published") throw new AppError("Publish the project first. Its units can only be on the website inside a published project.", 409);
    const problems = unit.publishProblems();
    if (problems.length) throw new AppError("This unit can't be published yet", 409, problems.map((message) => ({ field: "publication", message })));
    unit.publishedAt ??= new Date();
  }
  if (publicationStatus !== undefined) unit.publicationStatus = publicationStatus;
  unit.updatedBy = req.user._id;
  await unit.save();
  res.json({ success: true, unit: await loadUnitForStaff(unit._id) });
});

// PATCH /api/units/:id/assign (Admin)
export const assignUnit = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  unit.assignedAgent = await resolveActiveAgent(req.body.assignedAgent, req.agencyId);
  unit.updatedBy = req.user._id;
  await unit.save();
  res.json({ success: true, unit: await loadUnitForStaff(unit._id) });
});

// DELETE /api/units/:id (Admin) — same rule as properties: not live, no leads, no visits
export const deleteUnit = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  if (unit.publicationStatus === "published") throw new AppError("This unit is live on the website. Unpublish or archive it first, then delete it.", 409);
  const [leads, visits] = await Promise.all([
    Lead.countDocuments({ agencyId: req.agencyId, projectUnitId: unit._id }),
    Appointment.countDocuments({ agencyId: req.agencyId, projectUnitId: unit._id }),
  ]);
  if (leads || visits) throw new AppError(`${leads} lead(s) and ${visits} visit(s) are linked to this unit, so it can't be deleted. Archive it instead.`, 409);
  await ProjectUnit.deleteOne({ _id: unit._id });
  await Promise.all(unit.images.map((img) => deleteImage(img.publicId)));
  res.json({ success: true, message: `${unit.referenceCode} was deleted` });
});

// ---------- Photos (Admin) ----------
export const addUnitImages = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  const images = await addGalleryImages({ doc: unit, field: "images", files: req.files, folder: unitImageFolder(req.agencyId, unit.projectId, unit._id), max: MAX_UNIT_IMAGES, actor: req.user });
  res.status(201).json({ success: true, images });
});
export const setUnitCover = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  res.json({ success: true, images: await setGalleryCover({ doc: unit, field: "images", imageId: req.params.imageId, actor: req.user }) });
});
export const removeUnitImage = asyncHandler(async (req, res) => {
  const unit = await findAccessibleUnit(req);
  res.json({ success: true, images: await removeGalleryImage({ doc: unit, field: "images", imageId: req.params.imageId, actor: req.user }) });
});
