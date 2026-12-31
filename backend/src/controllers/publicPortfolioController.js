import ConstructionPortfolio from "../models/ConstructionPortfolio.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { pageInfo } from "../services/propertyQueryService.js";

// Public website: PUBLISHED portfolio items only. Responses are built field by field (allowlist):
// Cloudinary ids, createdBy/updatedBy, agencyId and drafts never leave the server.

const publicImage = (img) => ({ url: img.url, isCover: img.isCover, label: img.label, width: img.width, height: img.height });
const coverOf = (images) => {
  const cover = images?.find((i) => i.isCover) ?? images?.[0];
  return cover ? publicImage(cover) : null;
};
const place = (l) => ({ city: l?.city ?? null, society: l?.society ?? null, block: l?.block ?? null });
const size = (s) => (s?.value ? { value: s.value, unit: s.unit } : null);

const card = (item) => ({
  slug: item.slug,
  title: item.title,
  serviceType: item.serviceType,
  builtBy: item.builtBy,
  location: place(item.location),
  completionYear: item.completionYear,
  plotSize: size(item.plotSize),
  isFeatured: item.isFeatured,
  coverImage: coverOf(item.images),
  hasBeforeAfter: item.images.some((i) => i.label === "before") && item.images.some((i) => i.label === "after"),
});

// GET /api/public/portfolio?serviceType=&featured=true&page=&limit=
export const listPublicPortfolio = asyncHandler(async (req, res) => {
  const query = req.validatedQuery;
  const agency = await getCurrentAgency();
  const filter = { agencyId: agency._id, publicationStatus: "published" };
  if (query.serviceType) filter.serviceType = query.serviceType;
  if (query.featured) filter.isFeatured = true;

  const [items, total] = await Promise.all([
    ConstructionPortfolio.find(filter)
      .select("slug title serviceType builtBy location completionYear plotSize isFeatured images")
      .sort({ isFeatured: -1, completionYear: -1, publishedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    ConstructionPortfolio.countDocuments(filter),
  ]);
  res.json({ success: true, items: items.map(card), pagination: pageInfo(query.page, query.limit, total) });
});

// GET /api/public/portfolio/:slug
export const getPublicPortfolioItem = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) throw new AppError("Portfolio item not found", 404);
  const agency = await getCurrentAgency();
  const item = await ConstructionPortfolio.findOne({ agencyId: agency._id, slug, publicationStatus: "published" });
  if (!item) throw new AppError("Portfolio item not found", 404); // drafts and archived items look the same as missing

  res.json({
    success: true,
    item: {
      ...card(item),
      description: item.description,
      images: item.images.map(publicImage), // with before / after labels
      // The page's "Want to build yours?" button opens the construction form with this service chosen
      inquiry: { requestedService: item.serviceType },
    },
  });
});
