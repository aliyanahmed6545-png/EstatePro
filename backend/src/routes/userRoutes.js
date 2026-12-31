import { Router } from "express";
import {
  listUsers,
  getUser,
  createUser,
  updateUser,
  updateUserStatus,
  deleteUser,
} from "../controllers/userController.js";
import { deleteUserQuerySchema } from "../validators/agentValidators.js";
import validate from "../middleware/validate.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  updateStatusSchema,
} from "../validators/userValidators.js";

import { track, tails } from "../services/activityService.js";

const router = Router();

// Every route below: must be logged in (401 if not) AND be an Admin (403 if not)
router.use(requireAuth, requireRole("admin"));

router.get("/", validate(listUsersQuerySchema, "query"), listUsers);
router.post("/", track("create", "user"), validate(createUserSchema), createUser);
router.get("/:id", getUser);
router.patch("/:id", track("update", "user"), validate(updateUserSchema), updateUser);
router.patch("/:id/status", track("activate", "user", "user", tails.active), validate(updateStatusSchema), updateUserStatus);
router.delete("/:id", track("delete", "user"), validate(deleteUserQuerySchema, "query"), deleteUser);

export default router;
