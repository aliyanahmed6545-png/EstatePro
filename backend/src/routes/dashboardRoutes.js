import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { getAdminDashboard, getAgentDashboard, getReports, listActivity } from "../controllers/dashboardController.js";
import { reportsQuerySchema, activityQuerySchema } from "../validators/settingsValidators.js";

// Module 8 — mounted at /api. Every route needs a login; the role decides which one.
const router = Router();

router.get("/dashboard/admin", requireAuth, requireRole("admin"), getAdminDashboard);
router.get("/dashboard/agent", requireAuth, requireRole("agent"), getAgentDashboard);
router.get("/reports", requireAuth, requireRole("admin"), validate(reportsQuerySchema, "query"), getReports);
router.get("/activity", requireAuth, requireRole("admin"), validate(activityQuerySchema, "query"), listActivity);

export default router;
