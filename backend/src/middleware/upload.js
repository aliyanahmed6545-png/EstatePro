import multer from "multer";
import AppError from "../utils/AppError.js";

export const MAX_PHOTO_MB = 5;
export const MAX_PHOTOS_PER_UPLOAD = 10;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Multer reads multipart/form-data (the format browsers use to send files).
// memoryStorage keeps each file in RAM as a Buffer: nothing is written to the server's disk,
// we pass the bytes straight to Cloudinary.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_MB * 1024 * 1024, files: MAX_PHOTOS_PER_UPLOAD },
  fileFilter: (req, file, callback) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return callback(null, true);
    callback(new AppError("Only JPG, PNG or WebP photos are allowed", 400));
  },
});

// Field name "images": the frontend appends each file as formData.append("images", file)
export const uploadPropertyImages = upload.array("images", MAX_PHOTOS_PER_UPLOAD);

// Module 5: one profile photo, field name "avatar"
export const uploadAvatarImage = upload.single("avatar");

// Module 6: "Sell or rent your property" — up to 3 optional photos ("images")
// plus the form's other fields as ONE JSON text field named "data".
export const uploadListingRequestImages = upload.array("images", 3);

// Module 10: construction inquiry — up to 5 optional photos (same "data" + "images" format)
export const uploadConstructionImages = upload.array("images", 5);

// Module 8: one agency logo (field "logo") and one testimonial photo (field "photo")
export const uploadLogoImage = upload.single("logo");
export const uploadTestimonialPhoto = upload.single("photo");

// multipart/form-data can only carry flat text fields, so nested data (location, size)
// travels as JSON in "data". This turns it back into a normal req.body for the validator.
// A plain JSON request (no photos) passes through unchanged.
export const parseMultipartData = (req, res, next) => {
  if (!req.is("multipart/form-data")) return next();
  try {
    req.body = JSON.parse(req.body?.data ?? "{}");
    next();
  } catch {
    next(new AppError("The form data could not be read", 400));
  }
};
