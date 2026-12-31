import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import {
  listLeads,
  getLead,
  getLeadHistory,
  createLead,
  updateLead,
  assignLead,
  updateLeadStatus,
  addLeadNote,
  deleteLead,
} from "../controllers/leadController.js";
import {
  listLeadsQuerySchema,
  createLeadSchema,
  updateLeadSchema,
  assignLeadSchema,
  leadStatusSchema,
  addNoteSchema,
} from "../validators/leadValidators.js";
import { track, tails } from "../services/activityService.js";
import { listLeadAppointments } from "../controllers/appointmentController.js";

// Dashboard lead routes. Admin: all leads. Agent: only leads assigned to them (leadScope in the service).
const router = Router();
router.use(requireAuth, requireRole("admin", "agent"));
const adminOnly = requireRole("admin");

router.get("/", validate(listLeadsQuerySchema, "query"), listLeads);
router.post("/", track("create", "lead"), validate(createLeadSchema), createLead);

router.get("/:id", getLead);
router.get("/:id/history", getLeadHistory);
router.get("/:id/appointments", listLeadAppointments); // Module 7
router.patch("/:id", track("update", "lead"), validate(updateLeadSchema), updateLead);
router.delete("/:id", adminOnly, track("delete", "lead"), deleteLead);

router.patch("/:id/assign", adminOnly, track("assign", "lead", "lead", tails.agent), validate(assignLeadSchema), assignLead);
router.patch("/:id/status", track("status", "lead", "lead", tails.status), validate(leadStatusSchema), updateLeadStatus);
router.post("/:id/notes", validate(addNoteSchema), addLeadNote);

export default router;
