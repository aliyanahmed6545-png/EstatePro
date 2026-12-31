import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import { locationsSchema } from "../validators/locationValidators.js";
import { getAgencyLocations, replaceAgencyLocations } from "../services/locationService.js";
import { audit } from "../services/activityService.js";

const router = Router();

router.use(requireAuth);

// GET /api/locations — the agency's city/society/phase/block list (dashboard forms and filters)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ success: true, locations: await getAgencyLocations(req.agencyId) });
  })
);

// PUT /api/locations (Admin) — save the whole edited list.
// Refused with 409 if it removes or renames a place that listings still use.
router.put(
  "/",
  requireRole("admin"),
  audit("update", "settings", () => ({ summary: "Updated the location list" })),
  validate(locationsSchema),
  asyncHandler(async (req, res) => {
    const locations = await replaceAgencyLocations(req.agencyId, req.body.locations, req.user._id);
    res.json({ success: true, locations });
  })
);

export default router;
