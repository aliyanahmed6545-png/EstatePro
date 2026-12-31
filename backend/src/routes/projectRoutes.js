import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { uploadPropertyImages } from "../middleware/upload.js";
import {
  listProjects,
  getProject,
  createProject,
  updateProject,
  updateProjectPublication,
  deleteProject,
  addProjectImages,
  setProjectCover,
  removeProjectImage,
} from "../controllers/projectController.js";
import { listProjectUnits, createUnit, bulkCreateUnits } from "../controllers/unitController.js";
import {
  listProjectsQuerySchema,
  createProjectSchema,
  updateProjectSchema,
  publicationSchema,
  createUnitSchema,
  bulkUnitsSchema,
  listUnitsQuerySchema,
} from "../validators/projectValidators.js";

import { track, audit, tails } from "../services/activityService.js";

// Module 9 — projects are managed by the Admin only (student's decision; agents work with their units at /api/units)
const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/", validate(listProjectsQuerySchema, "query"), listProjects);
router.post("/", track("create", "project"), validate(createProjectSchema), createProject);
router.get("/:id", getProject);
router.patch("/:id", track("update", "project"), validate(updateProjectSchema), updateProject);
router.delete("/:id", track("delete", "project"), deleteProject);
router.patch("/:id/publication", track("publish", "project", "project", tails.publication), validate(publicationSchema), updateProjectPublication);

router.post("/:id/images", uploadPropertyImages, addProjectImages);
router.patch("/:id/images/:imageId/cover", setProjectCover);
router.delete("/:id/images/:imageId", removeProjectImage);

// One project → many units
router.get("/:id/units", validate(listUnitsQuerySchema, "query"), listProjectUnits);
router.post("/:id/units", track("create", "unit"), validate(createUnitSchema), createUnit);
router.post("/:id/units/bulk", audit("create", "unit", (b) => ({ summary: `Bulk-added ${Array.isArray(b.created) ? b.created.length : b.created ?? 0} unit(s)` })), validate(bulkUnitsSchema), bulkCreateUnits);

export default router;
