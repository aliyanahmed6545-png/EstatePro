import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import {
  listAppointments,
  getAppointment,
  createAppointment,
  updateAppointment,
  confirmAppointment,
  rescheduleAppointment,
  cancelAppointment,
  completeAppointment,
  addAppointmentNote,
} from "../controllers/appointmentController.js";
import {
  listAppointmentsQuerySchema,
  createAppointmentSchema,
  updateAppointmentSchema,
  confirmSchema,
  rescheduleSchema,
  cancelSchema,
  completeSchema,
  appointmentNoteSchema,
} from "../validators/appointmentValidators.js";

import { track, tails } from "../services/activityService.js";

// Module 7. Agents see only their own visits (appointmentScope) and, as decided with the student,
// may only CONFIRM, COMPLETE and add NOTES. Scheduling, changing, rescheduling and cancelling are Admin-only.
const router = Router();
router.use(requireAuth, requireRole("admin", "agent"));
const adminOnly = requireRole("admin");

router.get("/", validate(listAppointmentsQuerySchema, "query"), listAppointments);
router.post("/", adminOnly, track("create", "appointment"), validate(createAppointmentSchema), createAppointment);
router.get("/:id", getAppointment);
router.patch("/:id", adminOnly, track("update", "appointment"), validate(updateAppointmentSchema), updateAppointment);

router.patch("/:id/confirm", track("status", "appointment", "appointment", tails.status), validate(confirmSchema), confirmAppointment);
router.patch("/:id/complete", track("status", "appointment", "appointment", tails.status), validate(completeSchema), completeAppointment);
router.post("/:id/notes", validate(appointmentNoteSchema), addAppointmentNote);
router.patch("/:id/reschedule", adminOnly, track("status", "appointment", "appointment", () => "rescheduled"), validate(rescheduleSchema), rescheduleAppointment);
router.patch("/:id/cancel", adminOnly, track("status", "appointment", "appointment", tails.status), validate(cancelSchema), cancelAppointment);

export default router;
