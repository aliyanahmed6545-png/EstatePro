import Project, { MAX_PROJECT_IMAGES } from "../models/Project.js";
import ProjectUnit from "../models/ProjectUnit.js";
import Lead from "../models/Lead.js";
import Appointment from "../models/Appointment.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { containsRegex } from "../utils/regex.js";
import { pageInfo } from "../services/propertyQueryService.js";
import { assertValidLocation } from "../services/locationService.js";
import { deleteImage, projectImageFolder } from "../services/imageService.js";
import {
  findProject,
  unitCountsFor,
  uniqueProjectSlug,
  addGalleryImages,
  setGalleryCover,
  removeGalleryImage,
} from "../services/projectService.js";

// Projects are managed by the Admin only (routes use requireRole("admin")).

const withCounts = async (project) => {
  const counts = await unitCountsFor(project.agencyId, [project._id]);
  return { ...project.toJSON(), unitCounts: counts.get(String(project._id)) };
};

const loadForStaff = async (id) => {
  const project = await Project.findById(id).populate("createdBy", "name").populate("updatedBy", "name");
  return withCounts(project);
};

// A published project must stay publishable after an edit
const assertStillPublishable = (project) => {
  if (project.publicationStatus !== "published") return;
  const problems = project.publishProblems();
  if (problems.length) {
    throw new AppError("This change would leave a published project incomplete. Fix it, or unpublish the project first.", 409, problems.map((message) => ({ field: "publication", message })));
  }
};

// GET /api/projects?search=&status=&projectType=&publicationStatus=&city=&page=&limit=
export const listProjects = asyncHandler(async (req, res) => {
  const query = req.validatedQuery;
  const filter = { agencyId: req.agencyId };
  if (query.status) filter.status = query.status;
  if (query.projectType) filter.projectType = query.projectType;
  if (query.publicationStatus) filter.publicationStatus = query.publicationStatus;
  if (query.city) filter["location.city"] = query.city;
  if (query.search) filter.$or = [{ projectName: containsRegex(query.search) }, { "developerDetails.name": containsRegex(query.search) }, { "location.society": containsRegex(query.search) }];

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .select("-description -developerDetails.about")
      .sort({ updatedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Project.countDocuments(filter),
  ]);
  // One aggregation for the whole page, not one query per project
  const counts = await unitCountsFor(req.agencyId, projects.map((p) => p._id));
  res.json({
    success: true,
    projects: projects.map((p) => ({ ...p.toJSON(), unitCounts: counts.get(String(p._id)) })),
    pagination: pageInfo(query.page, query.limit, total),
  });
});

// GET /api/projects/:id
export const getProject = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  res.json({ success: true, project: await loadForStaff(project._id) });
});

// POST /api/projects
export const createProject = asyncHandler(async (req, res) => {
  await assertValidLocation(req.agencyId, req.body.location);
  const project = await Project.create({
    ...req.body,
    agencyId: req.agencyId, // from the logged-in Admin, never from the body
    slug: await uniqueProjectSlug(req.agencyId, req.body.projectName),
    publicationStatus: "draft",
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });
  res.status(201).json({ success: true, project: await loadForStaff(project._id) });
});

// PATCH /api/projects/:id
export const updateProject = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  await assertValidLocation(req.agencyId, req.body.location);
  for (const [key, value] of Object.entries(req.body)) project.set(key, value === null && key === "developerDetails" ? undefined : value);
  project.updatedBy = req.user._id;
  await project.validate();
  assertStillPublishable(project);
  await project.save();
  res.json({ success: true, project: await loadForStaff(project._id) });
});

// PATCH /api/projects/:id/publication   { publicationStatus?, isFeatured? }
// Student's decision: archiving a project archives ALL its units too (hidden, history kept).
// Moving the project back to draft/published does NOT republish units: the Admin chooses which.
export const updateProjectPublication = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  const { publicationStatus, isFeatured } = req.body;
  let archivedUnits = 0;

  if (publicationStatus === "published" && project.publicationStatus !== "published") {
    const problems = project.publishProblems();
    if (problems.length) throw new AppError("This project can't be published yet", 409, problems.map((message) => ({ field: "publication", message })));
    project.publishedAt ??= new Date();
  }
  if (publicationStatus === "archived" && project.publicationStatus !== "archived") {
    const result = await ProjectUnit.updateMany(
      { agencyId: req.agencyId, projectId: project._id, publicationStatus: { $ne: "archived" } },
      { $set: { publicationStatus: "archived", updatedBy: req.user._id } }
    );
    archivedUnits = result.modifiedCount;
  }
  // Leaving "published" (to draft) also takes its published units off the website:
  // the public API only shows units of a published project anyway.
  if (publicationStatus !== undefined) project.publicationStatus = publicationStatus;
  if (isFeatured !== undefined) project.isFeatured = isFeatured;
  project.updatedBy = req.user._id;
  await project.save();
  res.json({ success: true, archivedUnits, project: await loadForStaff(project._id) });
});

// DELETE /api/projects/:id — only for mistakes: a project that was NEVER published, whose units have
// no leads or visits. It deletes its units and all photos too. Everything else: archive instead.
export const deleteProject = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  if (project.publishedAt) {
    throw new AppError("This project has been on the website, so it can't be deleted. Archive it instead (its units are archived too).", 409);
  }
  const units = await ProjectUnit.find({ agencyId: req.agencyId, projectId: project._id }).select("images publishedAt");
  const unitIds = units.map((u) => u._id);
  const link = { agencyId: req.agencyId, $or: [{ projectId: project._id }, { projectUnitId: { $in: unitIds } }] };
  const [leads, visits] = await Promise.all([Lead.countDocuments(link), Appointment.countDocuments(link)]);
  if (leads || visits) {
    throw new AppError(`${leads} lead(s) and ${visits} visit(s) are linked to this project or its units, so it can't be deleted. Archive it instead.`, 409);
  }

  await ProjectUnit.deleteMany({ agencyId: req.agencyId, projectId: project._id });
  await Project.deleteOne({ _id: project._id });
  const photos = [...project.projectImages, ...units.flatMap((u) => u.images)];
  await Promise.all(photos.map((img) => deleteImage(img.publicId)));
  res.json({ success: true, deletedUnits: units.length, message: `${project.projectName} was deleted` });
});

// ---------- Photos ----------
// POST /api/projects/:id/images (multipart, field "images")
export const addProjectImages = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  const images = await addGalleryImages({
    doc: project,
    field: "projectImages",
    files: req.files,
    folder: projectImageFolder(req.agencyId, project._id),
    max: MAX_PROJECT_IMAGES,
    actor: req.user,
  });
  res.status(201).json({ success: true, images });
});

export const setProjectCover = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  res.json({ success: true, images: await setGalleryCover({ doc: project, field: "projectImages", imageId: req.params.imageId, actor: req.user }) });
});

export const removeProjectImage = asyncHandler(async (req, res) => {
  const project = await findProject(req);
  const keepOne = project.publicationStatus === "published" ? "A published project needs at least one photo. Add another first, or unpublish it." : null;
  res.json({ success: true, images: await removeGalleryImage({ doc: project, field: "projectImages", imageId: req.params.imageId, actor: req.user, keepOne }) });
});
