import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { uploadPropertyImages } from "../middleware/upload.js";
import {
  listUnits,
  getUnit,
  updateUnit,
  rejectAgentUnitFields,
  updateUnitPublication,
  assignUnit,
  deleteUnit,
  addUnitImages,
  setUnitCover,
  removeUnitImage,
} from "../controllers/unitController.js";
import {
  listUnitsQuerySchema,
  adminUpdateUnitSchema,
  agentUpdateUnitSchema,
  publicationSchema,
  assignUnitSchema,
} from "../validators/projectValidators.js";

import { track, tails } from "../services/activityService.js";

// Module 9 — one unit. Admin: everything. Agent: only units assigned to them (unitScope),
// and only availability + description (student's decision).
const router = Router();
router.use(requireAuth, requireRole("admin", "agent"));
const adminOnly = requireRole("admin");

const validateUpdate = (req, res, next) => validate(req.user.role === "admin" ? adminUpdateUnitSchema : agentUpdateUnitSchema)(req, res, next);

router.get("/", validate(listUnitsQuerySchema, "query"), listUnits);
router.get("/:id", getUnit);
router.patch("/:id", track("update", "unit", "unit", tails.availability), rejectAgentUnitFields, validateUpdate, updateUnit);
router.delete("/:id", adminOnly, track("delete", "unit"), deleteUnit);
router.patch("/:id/publication", adminOnly, track("publish", "unit", "unit", tails.publication), validate(publicationSchema), updateUnitPublication);
router.patch("/:id/assign", adminOnly, track("assign", "unit", "unit", tails.agent), validate(assignUnitSchema), assignUnit);

router.post("/:id/images", adminOnly, uploadPropertyImages, addUnitImages);
router.patch("/:id/images/:imageId/cover", adminOnly, setUnitCover);
router.delete("/:id/images/:imageId", adminOnly, removeUnitImage);

export default router;
