import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { uploadPropertyImages } from "../middleware/upload.js";
import {
  listProperties,
  getProperty,
  createProperty,
  updateProperty,
  updatePublication,
  assignAgent,
  deleteProperty,
  rejectAgentOnlyFields,
  bulkAssign,
} from "../controllers/propertyController.js";
import { track, audit, tails } from "../services/activityService.js";
import { bulkAssignSchema } from "../validators/agentValidators.js";
import { addImages, setCoverImage, removeImage } from "../controllers/propertyImageController.js";
import {
  staffListQuerySchema,
  createPropertySchema,
  adminUpdatePropertySchema,
  agentUpdatePropertySchema,
  publicationSchema,
  assignSchema,
} from "../validators/propertyValidators.js";

const router = Router();

// Every property route needs a logged-in Admin or Agent.
// Which properties each one can reach is decided inside the controller (accessScope).
router.use(requireAuth, requireRole("admin", "agent"));

const adminOnly = requireRole("admin");

// One PATCH endpoint, two rule sets: the schema is picked by the user's role
const validateUpdate = (req, res, next) =>
  validate(req.user.role === "admin" ? adminUpdatePropertySchema : agentUpdatePropertySchema)(req, res, next);

router.get("/", validate(staffListQuerySchema, "query"), listProperties);
router.post("/", adminOnly, track("create", "property"), validate(createPropertySchema), createProperty);

// Module 5. Must come BEFORE "/:id", or Express would treat "bulk-assign" as an id.
router.patch("/bulk-assign", adminOnly, audit("assign", "property", (b) => ({ summary: `Bulk-assigned ${b.matched ?? 0} listing(s)` })), validate(bulkAssignSchema), bulkAssign);

router.get("/:id", getProperty);
router.patch("/:id", track("update", "property"), rejectAgentOnlyFields, validateUpdate, updateProperty);
router.delete("/:id", adminOnly, track("delete", "property"), deleteProperty);

router.patch("/:id/publication", adminOnly, track("publish", "property", "property", tails.publication), validate(publicationSchema), updatePublication);
router.patch("/:id/assign", adminOnly, track("assign", "property", "property", tails.agent), validate(assignSchema), assignAgent);

// Photos (Admin, or the assigned Agent)
router.post("/:id/images", uploadPropertyImages, addImages);
router.patch("/:id/images/:imageId/cover", setCoverImage);
router.delete("/:id/images/:imageId", removeImage);

export default router;
