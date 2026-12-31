import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { uploadLogoImage } from "../middleware/upload.js";
import { audit } from "../services/activityService.js";
import { getSettings, updateSettings, uploadLogo, removeLogo, getBrand } from "../controllers/settingsController.js";
import { updateSettingsSchema } from "../validators/settingsValidators.js";

// Module 8 — agency settings. Reading the brand: any staff. Everything else: Admin only.
const router = Router();
router.use(requireAuth);

router.get("/brand", requireRole("admin", "agent"), getBrand);

router.use(requireRole("admin"));
const logSettings = (summary) => audit("update", "settings", () => ({ summary }));

router.get("/", getSettings);
router.patch(
  "/",
  audit("update", "settings", (body, req) => ({
    summary: `Updated agency settings: ${Object.keys(req.body).join(", ")}`,
  })),
  validate(updateSettingsSchema),
  updateSettings
);
router.post("/logo", logSettings("Uploaded a new agency logo"), uploadLogoImage, uploadLogo);
router.delete("/logo", logSettings("Removed the agency logo"), removeLogo);

export default router;
