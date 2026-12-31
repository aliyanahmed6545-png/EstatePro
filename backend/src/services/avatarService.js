import AppError from "../utils/AppError.js";
import { env } from "../config/env.js";
import { uploadImage, deleteImage, looksLikeImage, avatarFolder } from "./imageService.js";

// Profile photos for ANY user (admins and agents). Used by /api/auth/me/avatar and /api/agents.

// Upload req.file (field "avatar") and save it as the user's photo; the old photo is deleted afterwards
export const saveAvatar = async (req, user) => {
  if (!env.cloudinary.isConfigured) {
    throw new AppError("Photo uploads are not available: Cloudinary is not configured on the server", 503);
  }
  if (!req.file) throw new AppError('Choose a photo (field "avatar")', 400);
  if (!looksLikeImage(req.file.buffer)) throw new AppError("This file is not a real JPG, PNG or WebP image", 400);

  const uploaded = await uploadImage(req.file.buffer, avatarFolder(req.agencyId)).catch((error) => {
    console.error("Cloudinary avatar upload failed:", error?.message || error);
    throw new AppError("Photo upload failed. Please try again.", 502);
  });

  const oldPublicId = user.avatar?.publicId;
  user.avatar = { url: uploaded.secure_url, publicId: uploaded.public_id };
  try {
    await user.save();
  } catch (error) {
    await deleteImage(uploaded.public_id); // keep Cloudinary clean
    throw error;
  }
  if (oldPublicId) await deleteImage(oldPublicId); // the old photo is no longer used
  return user;
};

export const clearAvatar = async (user) => {
  const oldPublicId = user.avatar?.publicId;
  user.avatar = undefined;
  await user.save();
  if (oldPublicId) await deleteImage(oldPublicId);
  return user;
};
