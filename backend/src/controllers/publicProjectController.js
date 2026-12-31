import mongoose from "mongoose";
import Project from "../models/Project.js";
import ProjectUnit from "../models/ProjectUnit.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { pageInfo } from "../services/propertyQueryService.js";
import { unitCountsFor, buildUnitFilter, UNIT_SORT, unitTitle } from "../services/projectService.js";

// Public website: published projects only, and only published units INSIDE a published project.
// Every response is built field by field (allowlist), so internal data (createdBy, Cloudinary ids,
// developer phone, agencyId, drafts) can never reach the website.

const publicImage = (img) => ({ url: img.url, isCover: img.isCover, width: img.width, height: img.height });
const coverOf = (images) => {
  const cover = images?.find((i) => i.isCover) ?? images?.[0];
  return cover ? publicImage(cover) : null;
};
const publicLocation = (l, full = false) => ({
  city: l.city,
  society: l.society,
  phase: l.phase ?? null,
  block: l.block ?? null,
  ...(full && { address: l.address ?? null, mapUrl: l.mapUrl ?? null }),
});
const SLUG = /^[a-z0-9-]{1,200}$/;
const cleanSlug = (raw, what) => {
  const slug = String(raw).toLowerCase();
  if (!SLUG.test(slug)) throw new AppError(`${what} not found`, 404);
  return slug;
};

const projectCard = (p, counts) => ({
  slug: p.slug,
  projectName: p.projectName,
  projectType: p.projectType,
  status: p.status,
  location: publicLocation(p.location),
  startingPrice: p.priceOnRequest ? null : p.startingPrice,
  priceOnRequest: p.priceOnRequest,
  installmentAvailable: p.installmentAvailable,
  installmentNote: p.installmentAvailable ? (p.installmentNote ?? null) : null,
  expectedCompletionDate: p.expectedCompletionDate,
  actualCompletionDate: p.actualCompletionDate,
  developerName: p.developerDetails?.name ?? null,
  isFeatured: p.isFeatured,
  coverImage: coverOf(p.projectImages),
  units: { total: counts?.total ?? 0, available: counts?.available ?? 0, fromPrice: counts?.minPrice ?? null },
});

const unitCard = (u, project) => ({
  referenceCode: u.referenceCode,
  slug: u.slug,
  title: unitTitle(u, project),
  unitNumber: u.unitNumber,
  unitType: u.unitType,
  floor: u.floor,
  block: u.block ?? null,
  area: u.area?.value ? { value: u.area.value, unit: u.area.unit } : null,
  bedrooms: u.bedrooms,
  bathrooms: u.bathrooms,
  price: u.priceOnRequest ? null : u.price,
  priceOnRequest: u.priceOnRequest,
  isNegotiable: u.isNegotiable,
  installmentAvailable: u.installmentAvailable,
  purpose: u.purpose,
  availabilityStatus: u.availabilityStatus,
  coverImage: coverOf(u.images),
});

const findPublishedProject = async (agencyId, slug) => {
  const project = await Project.findOne({ agencyId, slug, publicationStatus: "published" }).lean();
  if (!project) throw new AppError("Project not found", 404); // drafts/archived look like a wrong address
  return project;
};

// GET /api/public/projects?city=&society=&status=&projectType=&featured=&page=&limit=
export const listPublicProjects = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  const query = req.validatedQuery;
  const filter = { agencyId: agency._id, publicationStatus: "published" };
  if (query.city) filter["location.city"] = query.city;
  if (query.society) filter["location.society"] = query.society;
  if (query.status) filter.status = query.status;
  if (query.projectType) filter.projectType = query.projectType;
  if (query.featured) filter.isFeatured = true;

  const [projects, total] = await Promise.all([
    Project.find(filter).sort({ isFeatured: -1, publishedAt: -1, _id: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Project.countDocuments(filter),
  ]);
  // Counts only PUBLISHED units: a customer must never see "40 units" when 30 are drafts
  const counts = await unitCountsFor(agency._id, projects.map((p) => p._id), { publishedOnly: true });
  res.json({ success: true, projects: projects.map((p) => projectCard(p, counts.get(String(p._id)))), pagination: pageInfo(query.page, query.limit, total) });
});

// GET /api/public/projects/:slug — the project page, with a summary per unit type
export const getPublicProject = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  const project = await findPublishedProject(agency._id, cleanSlug(req.params.slug, "Project"));
  const [counts, byType] = await Promise.all([
    unitCountsFor(agency._id, [project._id], { publishedOnly: true }),
    // "Shops: 8 available, from PKR 45 lakh" — $group by unit type
    ProjectUnit.aggregate([
      { $match: { agencyId: new mongoose.Types.ObjectId(String(agency._id)), projectId: project._id, publicationStatus: "published" } },
      {
        $group: {
          _id: "$unitType",
          total: { $sum: 1 },
          available: { $sum: { $cond: [{ $eq: ["$availabilityStatus", "available"] }, 1, 0] } },
          fromPrice: { $min: { $cond: [{ $and: [{ $eq: ["$availabilityStatus", "available"] }, { $gt: ["$price", 0] }] }, "$price", null] } },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, unitType: "$_id", total: 1, available: 1, fromPrice: 1 } },
    ]),
  ]);
  res.json({
    success: true,
    project: {
      ...projectCard(project, counts.get(String(project._id))),
      location: publicLocation(project.location, true),
      description: project.description,
      amenities: project.amenities,
      numberOfFloors: project.numberOfFloors,
      totalUnits: project.totalUnits, // planned total announced by the developer
      developer: project.developerDetails?.name
        ? { name: project.developerDetails.name, website: project.developerDetails.website ?? null, about: project.developerDetails.about ?? null }
        : null,
      images: project.projectImages.map(publicImage),
      unitTypes: byType,
      updatedAt: project.updatedAt,
    },
  });
});

// GET /api/public/projects/:slug/units?unitType=&floor=&block=&purpose=&availabilityStatus=&minPrice=&maxPrice=&sort=&page=&limit=
export const listPublicProjectUnits = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  const project = await findPublishedProject(agency._id, cleanSlug(req.params.slug, "Project"));
  const query = req.validatedQuery;
  // The server's rules come AFTER the visitor's filters, so they can't be overridden
  const filter = { ...buildUnitFilter(query), agencyId: agency._id, projectId: project._id, publicationStatus: "published" };
  const [units, total] = await Promise.all([
    ProjectUnit.find(filter)
      .sort(UNIT_SORT[query.sort])
      .collation({ locale: "en", numericOrdering: true })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    ProjectUnit.countDocuments(filter),
  ]);
  res.json({ success: true, units: units.map((u) => unitCard(u, project)), pagination: pageInfo(query.page, query.limit, total) });
});

// GET /api/public/units/:slug — one unit's own page (unit AND its project must be published)
export const getPublicUnit = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  const unit = await ProjectUnit.findOne({ agencyId: agency._id, slug: cleanSlug(req.params.slug, "Unit"), publicationStatus: "published" })
    .populate("assignedAgent", "name avatar.url agentProfile.slug agentProfile.publicationStatus isActive")
    .lean();
  const project = unit && (await Project.findOne({ _id: unit.projectId, agencyId: agency._id, publicationStatus: "published" }).lean());
  if (!unit || !project) throw new AppError("Unit not found", 404);
  const agent = unit.assignedAgent?.isActive
    ? {
        name: unit.assignedAgent.name,
        avatarUrl: unit.assignedAgent.avatar?.url ?? null,
        slug: unit.assignedAgent.agentProfile?.publicationStatus === "published" ? unit.assignedAgent.agentProfile.slug : null,
      }
    : null;
  res.json({
    success: true,
    unit: {
      ...unitCard(unit, project),
      description: unit.description,
      features: unit.features,
      installmentNote: unit.installmentAvailable ? (unit.installmentNote ?? null) : null,
      images: unit.images.map(publicImage),
      location: publicLocation(project.location, true), // a unit's location is its project's location
      project: {
        slug: project.slug,
        projectName: project.projectName,
        projectType: project.projectType,
        status: project.status,
        developerName: project.developerDetails?.name ?? null,
        installmentAvailable: project.installmentAvailable,
        coverImage: coverOf(project.projectImages),
      },
      agent,
      updatedAt: unit.updatedAt,
    },
  });
});
