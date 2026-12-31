import mongoose from "mongoose";
import Testimonial from "../models/Testimonial.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { replaceSingleImage, clearSingleImage } from "../services/singleImageService.js";
import { testimonialFolder, deleteImage } from "../services/imageService.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Same-agency lookup: another agency's id simply "does not exist" (404)
const findTestimonial = async (req) => {
  const t = mongoose.isValidObjectId(req.params.id) ? await Testimonial.findOne({ _id: req.params.id, agencyId: req.agencyId }) : null;
  if (!t) throw new AppError("Testimonial not found", 404);
  return t;
};

// "" in optional text = remove it
const apply = (doc, body) => {
  for (const [k, v] of Object.entries(body)) doc[k] = v === "" ? undefined : v;
};

// GET /api/testimonials (Admin)
export const listTestimonials = asyncHandler(async (req, res) => {
  const { publicationStatus, search, page, limit } = req.validatedQuery;
  const filter = { agencyId: req.agencyId };
  if (publicationStatus) filter.publicationStatus = publicationStatus;
  if (search) filter.$or = [{ customerName: new RegExp(escapeRegex(search), "i") }, { text: new RegExp(escapeRegex(search), "i") }];

  const [testimonials, total] = await Promise.all([
    Testimonial.find(filter).sort({ displayOrder: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Testimonial.countDocuments(filter),
  ]);
  res.json({ success: true, testimonials, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
});

export const getTestimonial = asyncHandler(async (req, res) => {
  res.json({ success: true, testimonial: await findTestimonial(req) });
});

export const createTestimonial = asyncHandler(async (req, res) => {
  const t = new Testimonial({ agencyId: req.agencyId, createdBy: req.user._id, updatedBy: req.user._id });
  apply(t, req.body);
  await t.save();
  res.status(201).json({ success: true, testimonial: t });
});

export const updateTestimonial = asyncHandler(async (req, res) => {
  const t = await findTestimonial(req);
  apply(t, req.body);
  t.updatedBy = req.user._id;
  await t.save();
  res.json({ success: true, testimonial: t });
});

// Testimonials have no links from other records, so a real delete is safe here
export const deleteTestimonial = asyncHandler(async (req, res) => {
  const t = await findTestimonial(req);
  await t.deleteOne();
  if (t.photo?.publicId) await deleteImage(t.photo.publicId);
  res.json({ success: true, message: `Testimonial by ${t.customerName} was deleted` });
});

export const uploadTestimonialPhotoCtrl = asyncHandler(async (req, res) => {
  const t = await findTestimonial(req);
  await replaceSingleImage({ file: req.file, doc: t, field: "photo", folder: testimonialFolder(req.agencyId) });
  res.status(201).json({ success: true, testimonial: t });
});

export const removeTestimonialPhoto = asyncHandler(async (req, res) => {
  const t = await findTestimonial(req);
  if (!t.photo) throw new AppError("There is no photo to remove", 404);
  await clearSingleImage({ doc: t, field: "photo" });
  res.json({ success: true, testimonial: t });
});

// GET /api/public/testimonials — published only, allowlisted fields
export const listPublicTestimonials = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  const rows = await Testimonial.find({ agencyId: agency._id, publicationStatus: "published" })
    .sort({ displayOrder: 1, createdAt: -1 })
    .limit(req.validatedQuery.limit)
    .lean();
  const testimonials = rows.map((t) => ({
    id: t._id,
    customerName: t.customerName,
    locationNote: t.locationNote ?? null,
    text: t.text,
    rating: t.rating ?? null,
    photoUrl: t.photo?.url ?? null,
  }));
  res.json({ success: true, testimonials });
});
