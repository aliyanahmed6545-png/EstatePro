import Property, { MAX_IMAGES } from "../models/Property.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { uploadImage, deleteImage, looksLikeImage, propertyImageFolder } from "../services/imageService.js";
import { findAccessibleProperty } from "./propertyController.js";
import { env } from "../config/env.js";

// Photos: Admin, or the Agent assigned to the property (decision 1).

// Upload photos: Multer → (check real file type) → Cloudinary → save { url, publicId } on the property
// POST /api/properties/:id/images   multipart/form-data, field "images" (1–10 files)
export const addImages = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req);

  if (!env.cloudinary.isConfigured) {
    throw new AppError("Photo uploads are not available: Cloudinary is not configured on the server", 503);
  }

  const files = req.files ?? [];
  if (files.length === 0) throw new AppError('Choose at least one photo (field "images")', 400);

  if (property.images.length + files.length > MAX_IMAGES) {
    const left = MAX_IMAGES - property.images.length;
    throw new AppError(`A property can have at most ${MAX_IMAGES} photos. You can add ${Math.max(0, left)} more.`, 400);
  }

  const notImages = files.filter((file) => !looksLikeImage(file.buffer)).map((file) => file.originalname);
  if (notImages.length > 0) {
    throw new AppError(`These files are not real JPG, PNG or WebP images: ${notImages.join(", ")}`, 400);
  }

  // Upload all, in parallel. If ANY upload fails, remove the ones that succeeded
  // so no half-finished photos are left behind on Cloudinary.
  const folder = propertyImageFolder(req.agencyId, property._id);
  const results = await Promise.allSettled(files.map((file) => uploadImage(file.buffer, folder)));
  const uploaded = results.filter((r) => r.status === "fulfilled").map((r) => r.value);

  if (uploaded.length !== files.length) {
    await Promise.all(uploaded.map((u) => deleteImage(u.public_id)));
    const reason = results.find((r) => r.status === "rejected")?.reason;
    console.error("Cloudinary upload failed:", reason?.message || reason);
    throw new AppError("Photo upload failed. Please try again.", 502);
  }

  for (const u of uploaded) {
    property.images.push({ url: u.secure_url, publicId: u.public_id, width: u.width, height: u.height });
  }
  property.updatedBy = req.user._id;

  try {
    await property.save(); // the first photo becomes the cover automatically
  } catch (error) {
    await Promise.all(uploaded.map((u) => deleteImage(u.public_id))); // keep Cloudinary clean
    throw error;
  }

  res.status(201).json({ success: true, images: property.images });
});

// PATCH /api/properties/:id/images/:imageId/cover
export const setCoverImage = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req);
  const image = property.images.id(req.params.imageId);
  if (!image) throw new AppError("Photo not found", 404);

  property.images.forEach((img) => {
    img.isCover = img._id.equals(image._id);
  });
  property.updatedBy = req.user._id;
  await property.save();

  res.json({ success: true, images: property.images });
});

// DELETE /api/properties/:id/images/:imageId — removes it from the listing AND from Cloudinary
export const removeImage = asyncHandler(async (req, res) => {
  const property = await findAccessibleProperty(req);
  const image = property.images.id(req.params.imageId);
  if (!image) throw new AppError("Photo not found", 404);

  if (property.publicationStatus === "published" && property.images.length === 1) {
    throw new AppError("A published property needs at least one photo. Add another photo first, or unpublish it.", 409);
  }

  const { publicId } = image;
  property.images.pull(image._id); // if it was the cover, the next photo becomes the cover on save
  property.updatedBy = req.user._id;
  await property.save();

  await deleteImage(publicId); // after the database change succeeded

  res.json({ success: true, images: property.images });
});
