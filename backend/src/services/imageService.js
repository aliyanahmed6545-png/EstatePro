import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

let configured = false;

// Configure Cloudinary once, the first time it's needed
const getCloudinary = () => {
  if (!env.cloudinary.isConfigured) {
    throw new AppError("Photo uploads are not available: Cloudinary is not configured on the server", 503);
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
      secure: true, // https URLs
    });
    configured = true;
  }
  return cloudinary;
};

// The first bytes of a file reveal its real type ("magic numbers"). The browser's
// reported type can be faked, so we check the bytes too before uploading.
export const looksLikeImage = (buffer) => {
  if (!buffer || buffer.length < 12) return false;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp = buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return isJpeg || isPng || isWebp;
};

// Upload one image (held in memory by Multer) into a Cloudinary folder.
// Very large photos are scaled down to at most 2000 px to save storage and load faster.
export const uploadImage = (buffer, folder) =>
  new Promise((resolve, reject) => {
    let client;
    try {
      client = getCloudinary();
    } catch (error) {
      return reject(error);
    }
    const stream = client.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        transformation: [{ width: 2000, height: 2000, crop: "limit", quality: "auto" }],
      },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    stream.end(buffer);
  });

// Delete an image from Cloudinary using its publicId. A failure here must not break the
// user's action (the photo is already removed from the listing), so it's logged instead.
export const deleteImage = async (publicId) => {
  try {
    await getCloudinary().uploader.destroy(publicId, { invalidate: true });
  } catch (error) {
    console.error(`Cloudinary: could not delete ${publicId}:`, error.message || error);
  }
};

export const leadImageFolder = (agencyId) => `estatepro/${agencyId}/lead-requests`;

export const avatarFolder =(agencyId) => `estatepro/${agencyId}/avatars`;

export const propertyImageFolder =(agencyId, propertyId) => `estatepro/${agencyId}/properties/${propertyId}`;

// Module 9: a project's photos, and each unit's photos inside the project's folder
export const projectImageFolder = (agencyId, projectId) => `estatepro/${agencyId}/projects/${projectId}`;
// Module 10: construction portfolio photos
export const portfolioImageFolder = (agencyId, itemId) => `estatepro/${agencyId}/portfolio/${itemId}`;
export const unitImageFolder =(agencyId, projectId, unitId) => `estatepro/${agencyId}/projects/${projectId}/units/${unitId}`;
// Module 8: agency logo and testimonial photos
export const brandingFolder = (agencyId) => `estatepro/${agencyId}/branding`;
export const testimonialFolder = (agencyId) => `estatepro/${agencyId}/testimonials`;
