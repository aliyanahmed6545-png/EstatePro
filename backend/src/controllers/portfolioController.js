import ConstructionPortfolio, { MAX_PORTFOLIO_IMAGES } from "../models/ConstructionPortfolio.js";
import { constructionBrand } from "../services/settingsService.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { containsRegex } from "../utils/regex.js";
import { makeSlugBase } from "../utils/slugify.js";
import { isValidId } from "../validators/userValidators.js";
import { pageInfo } from "../services/propertyQueryService.js";
import { deleteImage, portfolioImageFolder } from "../services/imageService.js";
import { addGalleryImages, setGalleryCover, removeGalleryImage } from "../services/projectService.js";

// Module 10 — construction portfolio, managed by the Admin only (routes use requireRole("admin")).

// Always { _id, agencyId } together: an item of another agency is simply "not found"
const findItem = async (req) => {
  if (!isValidId(req.params.id)) throw new AppError("Portfolio item not found", 404);
  const item = await ConstructionPortfolio.findOne({ _id: req.params.id, agencyId: req.agencyId });
  if (!item) throw new AppError("Portfolio item not found", 404);
  return item;
};

const loadForStaff = (id) => ConstructionPortfolio.findById(id).populate("createdBy", "name").populate("updatedBy", "name");

const uniqueSlug = async (agencyId, title) => {
  const base = makeSlugBase(title) || "work";
  for (let i = 1; i <= 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!(await ConstructionPortfolio.exists({ agencyId, slug }))) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
};

// "Built by" defaults to Settings → construction brand name (e.g. "Niaz Builders"), else the agency name (Module 8)
const defaultBuilder = async (agencyId) => (await constructionBrand(agencyId)) || "Our team";

const assertStillPublishable = (item) => {
  if (item.publicationStatus !== "published") return;
  const problems = item.publishProblems();
  if (problems.length) {
    throw new AppError("This change would leave a published item incomplete. Fix it, or unpublish it first.", 409, problems.map((message) => ({ field: "publication", message })));
  }
};

// GET /api/portfolio?search=&serviceType=&publicationStatus=&page=&limit=
export const listPortfolio = asyncHandler(async (req, res) => {
  const query = req.validatedQuery;
  const filter = { agencyId: req.agencyId };
  if (query.serviceType) filter.serviceType = query.serviceType;
  if (query.publicationStatus) filter.publicationStatus = query.publicationStatus;
  if (query.search) filter.$or = [{ title: containsRegex(query.search) }, { builtBy: containsRegex(query.search) }, { "location.city": containsRegex(query.search) }, { "location.society": containsRegex(query.search) }];

  const [items, total] = await Promise.all([
    ConstructionPortfolio.find(filter)
      .select("-description")
      .sort({ updatedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    ConstructionPortfolio.countDocuments(filter),
  ]);
  res.json({ success: true, items, pagination: pageInfo(query.page, query.limit, total) });
});

// GET /api/portfolio/:id
export const getPortfolioItem = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  res.json({ success: true, item: await loadForStaff(item._id) });
});

// POST /api/portfolio — starts as a draft
export const createPortfolioItem = asyncHandler(async (req, res) => {
  const item = await ConstructionPortfolio.create({
    ...req.body,
    builtBy: req.body.builtBy || (await defaultBuilder(req.agencyId)),
    agencyId: req.agencyId, // from the logged-in Admin, never from the body
    slug: await uniqueSlug(req.agencyId, req.body.title),
    publicationStatus: "draft",
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });
  res.status(201).json({ success: true, item: await loadForStaff(item._id) });
});

// PATCH /api/portfolio/:id
export const updatePortfolioItem = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  for (const [key, value] of Object.entries(req.body)) {
    if (key === "builtBy") item.builtBy = value || (await defaultBuilder(req.agencyId)); // cleared → agency name again
    else item.set(key, value === null && key === "plotSize" ? undefined : value);
  }
  item.updatedBy = req.user._id;
  await item.validate();
  assertStillPublishable(item);
  await item.save();
  res.json({ success: true, item: await loadForStaff(item._id) });
});

// PATCH /api/portfolio/:id/publication   { publicationStatus?, isFeatured? }
export const updatePortfolioPublication = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  const { publicationStatus, isFeatured } = req.body;
  if (publicationStatus === "published" && item.publicationStatus !== "published") {
    const problems = item.publishProblems();
    if (problems.length) throw new AppError("This item can't be published yet", 409, problems.map((message) => ({ field: "publication", message })));
    item.publishedAt ??= new Date();
  }
  if (publicationStatus !== undefined) item.publicationStatus = publicationStatus;
  if (isFeatured !== undefined) item.isFeatured = isFeatured;
  item.updatedBy = req.user._id;
  await item.save();
  res.json({ success: true, item: await loadForStaff(item._id) });
});

// DELETE /api/portfolio/:id — only an item that was never on the website; otherwise archive it
export const deletePortfolioItem = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  if (item.publishedAt) throw new AppError("This item has been on the website, so it can't be deleted. Archive it instead.", 409);
  await ConstructionPortfolio.deleteOne({ _id: item._id });
  await Promise.all(item.images.map((img) => deleteImage(img.publicId)));
  res.json({ success: true, message: `${item.title} was deleted` });
});

// ---------- Photos (same helpers as projects) ----------
export const addPortfolioImages = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  const images = await addGalleryImages({
    doc: item,
    field: "images",
    files: req.files,
    folder: portfolioImageFolder(req.agencyId, item._id),
    max: MAX_PORTFOLIO_IMAGES,
    actor: req.user,
  });
  res.status(201).json({ success: true, images });
});

export const setPortfolioCover = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  res.json({ success: true, images: await setGalleryCover({ doc: item, field: "images", imageId: req.params.imageId, actor: req.user }) });
});

// PATCH /api/portfolio/:id/images/:imageId   { label: "before" | "after" | "other" }
export const setPortfolioImageLabel = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  const image = item.images.id(req.params.imageId);
  if (!image) throw new AppError("Photo not found", 404);
  image.label = req.body.label;
  item.updatedBy = req.user._id;
  await item.save();
  res.json({ success: true, images: item.images });
});

export const removePortfolioImage = asyncHandler(async (req, res) => {
  const item = await findItem(req);
  const keepOne = item.publicationStatus === "published" ? "A published item needs at least one photo. Add another first, or unpublish it." : null;
  res.json({ success: true, images: await removeGalleryImage({ doc: item, field: "images", imageId: req.params.imageId, actor: req.user, keepOne }) });
});
