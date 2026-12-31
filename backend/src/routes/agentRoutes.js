import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { uploadAvatarImage } from "../middleware/upload.js";
import {
  listAgents,
  getAgent,
  createAgent,
  updateAgent,
  updateAgentStatus,
  uploadAgentAvatar,
  removeAgentAvatar,
  getMyAgentProfile,
  updateMyAgentProfile,
  uploadMyAvatar,
  removeMyAvatar,
  forceOwnListings,
  deleteAgent,
} from "../controllers/agentController.js";
import { listProperties } from "../controllers/propertyController.js";
import { staffListQuerySchema } from "../validators/propertyValidators.js";
import {
  listAgentsQuerySchema,
  createAgentSchema,
  updateAgentSchema,
  updateMyAgentProfileSchema,
  agentStatusSchema,
  deleteUserQuerySchema,
} from "../validators/agentValidators.js";

import { track, tails } from "../services/activityService.js";

const router = Router();
router.use(requireAuth);

// ---- The logged-in agent (must come BEFORE "/:id", or "me" would be read as an id) ----
const agentOnly = requireRole("agent");
router.get("/me", agentOnly, getMyAgentProfile);
router.patch("/me", agentOnly, validate(updateMyAgentProfileSchema), updateMyAgentProfile);
router.post("/me/avatar", agentOnly, uploadAvatarImage, uploadMyAvatar);
router.delete("/me/avatar", agentOnly, removeMyAvatar);
router.get("/me/properties", agentOnly, validate(staffListQuerySchema, "query"), forceOwnListings, listProperties);

// ---- Admin only ----
router.use(requireRole("admin"));
router.get("/", validate(listAgentsQuerySchema, "query"), listAgents);
router.post("/", track("create", "user", "agent"), validate(createAgentSchema), createAgent);
router.get("/:id", getAgent);
router.patch("/:id", track("update", "user", "agent"), validate(updateAgentSchema), updateAgent);
router.patch("/:id/status", track("activate", "user", "agent", tails.active), validate(agentStatusSchema), updateAgentStatus);
router.post("/:id/avatar", uploadAvatarImage, uploadAgentAvatar);
router.delete("/:id/avatar", removeAgentAvatar);
router.delete("/:id", track("delete", "user"), validate(deleteUserQuerySchema, "query"), deleteAgent);

export default router;
