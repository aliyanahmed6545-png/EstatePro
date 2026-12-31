import AppError from "../utils/AppError.js";
import { env } from "../config/env.js";
import { uploadImage, deleteImage, looksLikeImage } from "./imageService.js";

// Module 8 — "one picture per record" (agency logo, testimonial photo).
// Same safe steps as profile photos: check the real file bytes → upload → save → delete the old one.
export const replaceSingleImage = async ({ file, doc, field, folder }) => {
  if (!env.cloudinary.isConfigured) {
    throw new AppError("Photo uploads are not available: Cloudinary is not configured on the server", 503);
  }
  if (!file) throw new AppError("Choose a photo", 400);
  if (!looksLikeImage(file.buffer)) throw new AppError("This file is not a real JPG, PNG or WebP image", 400);

  const uploaded = await uploadImage(file.buffer, folder).catch((error) => {
    console.error("Cloudinary upload failed:", error?.message || error);
    throw new AppError("Photo upload failed. Please try again.", 502);
  });

  const oldPublicId = doc[field]?.publicId;
  doc[field] = { url: uploaded.secure_url, publicId: uploaded.public_id };
  try {
    await doc.save();
  } catch (error) {
    await deleteImage(uploaded.public_id);
    throw error;
  }
  if (oldPublicId) await deleteImage(oldPublicId);
  return doc;
};

export const clearSingleImage = async ({ doc, field }) => {
  const oldPublicId = doc[field]?.publicId;
  doc[field] = undefined;
  await doc.save();
  if (oldPublicId) await deleteImage(oldPublicId);
  return doc;
};
