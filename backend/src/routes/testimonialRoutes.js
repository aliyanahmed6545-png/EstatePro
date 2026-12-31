import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { uploadTestimonialPhoto } from "../middleware/upload.js";
import { track } from "../services/activityService.js";
import {
  listTestimonials,
  getTestimonial,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
  uploadTestimonialPhotoCtrl,
  removeTestimonialPhoto,
} from "../controllers/testimonialController.js";
import { listTestimonialsQuerySchema, createTestimonialSchema, updateTestimonialSchema } from "../validators/settingsValidators.js";

// Module 8 — testimonials. Admin only.
const router = Router();
router.use(requireAuth, requireRole("admin"));

const tail = (doc, body, req) => (req.body?.publicationStatus ? `now ${req.body.publicationStatus}` : "");

router.get("/", validate(listTestimonialsQuerySchema, "query"), listTestimonials);
router.post("/", track("create", "testimonial"), validate(createTestimonialSchema), createTestimonial);
router.get("/:id", getTestimonial);
router.patch("/:id", track("update", "testimonial", "testimonial", tail), validate(updateTestimonialSchema), updateTestimonial);
router.delete("/:id", track("delete", "testimonial"), deleteTestimonial);
router.post("/:id/photo", track("photos", "testimonial"), uploadTestimonialPhoto, uploadTestimonialPhotoCtrl);
router.delete("/:id/photo", track("photos", "testimonial"), removeTestimonialPhoto);

export default router;
