import mongoose from "mongoose";
import Project from "../models/Project.js";
import ProjectUnit from "../models/ProjectUnit.js";
import AppError from "../utils/AppError.js";
import { makeSlugBase } from "../utils/slugify.js";
import { containsRegex } from "../utils/regex.js";
import { isValidId } from "../validators/userValidators.js";
import { uploadImage, deleteImage, looksLikeImage } from "./imageService.js";
import { env } from "../config/env.js";

// ---------- Labels (also used to build unit titles) ----------
export const UNIT_TYPE_LABELS = {
  shop: "Shop",
  office: "Office",
  flat: "Flat",
  apartment: "Apartment",
  house: "House",
  villa: "Villa",
  residential_plot: "Residential plot",
  commercial_plot: "Commercial plot",
  other: "Unit",
};
// "Shop G-01 · Niaz Heights" — used in lead/visit snapshots and the website
export const unitTitle = (unit, project) => `${UNIT_TYPE_LABELS[unit.unitType] ?? "Unit"} ${unit.unitNumber}${project ? ` · ${project.projectName}` : ""}`;

// ---------- Access ----------
// Projects: Admin only. Units: Admin → all of the agency; Agent → only units assigned to them.
export const unitScope = (req) =>
  req.user.role === "agent" ? { agencyId: req.agencyId, assignedAgent: req.user._id } : { agencyId: req.agencyId };

export const findProject = async (req, id = req.params.id) => {
  if (!isValidId(id)) throw new AppError("Project not found", 404);
  const project = await Project.findOne({ _id: id, agencyId: req.agencyId }); // same agency, always
  if (!project) throw new AppError("Project not found", 404);
  return project;
};

export const findAccessibleUnit = async (req) => {
  if (!isValidId(req.params.id)) throw new AppError("Unit not found", 404);
  const unit = await ProjectUnit.findOne({ _id: req.params.id, ...unitScope(req) });
  if (!unit) throw new AppError("Unit not found", 404); // 404, not 403: no hint that it exists
  return unit;
};

export const loadUnitForStaff = (id) =>
  ProjectUnit.findById(id)
    .populate("projectId", "projectName slug location status publicationStatus projectType installmentAvailable projectImages")
    .populate("assignedAgent", "name phone isActive")
    .populate("createdBy", "name")
    .populate("updatedBy", "name");

// ---------- Counts (aggregation) ----------
// "12 available of 40 units" for many projects in ONE database round trip:
//   $match → units of these projects (optionally published only)
//   $group → one row per project, counting all units and each availability
// We COUNT instead of storing counters on the project: a stored counter must be updated on every
// add, delete, bulk add and status change, and one missed update makes it wrong forever.
// With the { agencyId, projectId, availabilityStatus } index this is fast.
export const unitCountsFor = async (agencyId, projectIds, { publishedOnly = false } = {}) => {
  const match = {
    agencyId: new mongoose.Types.ObjectId(String(agencyId)),
    projectId: { $in: projectIds.map((id) => new mongoose.Types.ObjectId(String(id))) },
  };
  if (publishedOnly) match.publicationStatus = "published";
  const rows = await ProjectUnit.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$projectId",
        total: { $sum: 1 },
        available: { $sum: { $cond: [{ $eq: ["$availabilityStatus", "available"] }, 1, 0] } },
        reserved: { $sum: { $cond: [{ $eq: ["$availabilityStatus", "reserved"] }, 1, 0] } },
        sold: { $sum: { $cond: [{ $eq: ["$availabilityStatus", "sold"] }, 1, 0] } },
        rented: { $sum: { $cond: [{ $eq: ["$availabilityStatus", "rented"] }, 1, 0] } },
        published: { $sum: { $cond: [{ $eq: ["$publicationStatus", "published"] }, 1, 0] } },
        minPrice: { $min: { $cond: [{ $and: [{ $eq: ["$availabilityStatus", "available"] }, { $gt: ["$price", 0] }] }, "$price", null] } },
      },
    },
  ]);
  const empty = { total: 0, available: 0, reserved: 0, sold: 0, rented: 0, published: 0, minPrice: null };
  const map = new Map(rows.map(({ _id, ...c }) => [String(_id), c]));
  for (const id of projectIds) if (!map.has(String(id))) map.set(String(id), { ...empty });
  return map;
};

// ---------- Slugs ----------
// Projects have no reference code, so the slug is the name, made unique with -2, -3... if needed
export const uniqueProjectSlug = async (agencyId, name) => {
  const base = makeSlugBase(name) || "project";
  for (let i = 1; i <= 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!(await Project.exists({ agencyId, slug }))) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
};

// ---------- Unit filters (staff and website use the same rules) ----------
export const buildUnitFilter = (query) => {
  const filter = {};
  if (query.unitType) filter.unitType = query.unitType;
  if (query.floor !== undefined) filter.floor = query.floor;
  if (query.block) filter.block = containsRegex(query.block);
  if (query.purpose) filter.purpose = query.purpose;
  if (query.availabilityStatus) filter.availabilityStatus = query.availabilityStatus;
  if (query.publicationStatus) filter.publicationStatus = query.publicationStatus;
  if (query.assignedAgent === "unassigned") filter.assignedAgent = null;
  else if (query.assignedAgent) filter.assignedAgent = new mongoose.Types.ObjectId(query.assignedAgent);
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
  }
  if (query.search) filter.$or = [{ unitNumber: containsRegex(query.search) }, { referenceCode: containsRegex(query.search) }];
  return filter;
};

export const UNIT_SORT = {
  unit: { floor: 1, unitNumber: 1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
  size_asc: { areaSqft: 1, _id: 1 },
  size_desc: { areaSqft: -1, _id: -1 },
  newest: { createdAt: -1, _id: -1 },
};

// ---------- Photos (projects use the field "projectImages", units "images") ----------
export const addGalleryImages = async ({ doc, field, files, folder, max, actor }) => {
  if (!env.cloudinary.isConfigured) throw new AppError("Photo uploads are not available: Cloudinary is not configured on the server", 503);
  if (!files?.length) throw new AppError('Choose at least one photo (field "images")', 400);
  const list = doc[field];
  if (list.length + files.length > max) throw new AppError(`At most ${max} photos. You can add ${Math.max(0, max - list.length)} more.`, 400);
  const bad = files.filter((f) => !looksLikeImage(f.buffer)).map((f) => f.originalname);
  if (bad.length) throw new AppError(`These files are not real JPG, PNG or WebP images: ${bad.join(", ")}`, 400);

  // Upload all; if any fails, remove the ones that worked (no half-finished uploads)
  const results = await Promise.allSettled(files.map((f) => uploadImage(f.buffer, folder)));
  const uploaded = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
  if (uploaded.length !== files.length) {
    await Promise.all(uploaded.map((u) => deleteImage(u.public_id)));
    throw new AppError("Photo upload failed. Please try again.", 502);
  }
  for (const u of uploaded) list.push({ url: u.secure_url, publicId: u.public_id, width: u.width, height: u.height });
  doc.updatedBy = actor._id;
  try {
    await doc.save();
  } catch (error) {
    await Promise.all(uploaded.map((u) => deleteImage(u.public_id)));
    throw error;
  }
  return doc[field];
};

export const setGalleryCover = async ({ doc, field, imageId, actor }) => {
  const image = doc[field].id(imageId);
  if (!image) throw new AppError("Photo not found", 404);
  doc[field].forEach((img) => (img.isCover = img._id.equals(image._id)));
  doc.updatedBy = actor._id;
  await doc.save();
  return doc[field];
};

export const removeGalleryImage = async ({ doc, field, imageId, actor, keepOne }) => {
  const image = doc[field].id(imageId);
  if (!image) throw new AppError("Photo not found", 404);
  if (keepOne && doc[field].length === 1) throw new AppError(keepOne, 409);
  const { publicId } = image;
  doc[field].pull(image._id);
  doc.updatedBy = actor._id;
  await doc.save();
  await deleteImage(publicId);
  return doc[field];
};
