import Appointment, { OPEN_APPOINTMENT_STATUSES, canMove } from "../models/Appointment.js";
import AppError from "../utils/AppError.js";
import { isValidId } from "../validators/userValidators.js";

export const TIMEZONE = "Asia/Karachi";

// "Sat, 20 Dec, 3:30 pm" in Pakistan time — correct whatever timezone the SERVER runs in,
// because Intl is told the timezone explicitly (we never rely on the machine's local time).
export const formatPk = (date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(date);

// Today's date in Pakistan, "2026-12-11"
export const todayPk = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());

// ---------- Access ----------
// Admin → all appointments of the agency. Agent → only the ones assigned to them.
export const appointmentScope = (req) =>
  req.user.role === "agent" ? { agencyId: req.agencyId, assignedAgent: req.user._id } : { agencyId: req.agencyId };

export const findAccessibleAppointment = async (req) => {
  if (!isValidId(req.params.id)) throw new AppError("Appointment not found", 404);
  const appointment = await Appointment.findOne({ _id: req.params.id, ...appointmentScope(req) });
  if (!appointment) throw new AppError("Appointment not found", 404); // 404, not 403: doesn't confirm it exists
  return appointment;
};

export const loadAppointmentForStaff = (id) =>
  Appointment.findById(id)
    .populate("assignedAgent", "name phone avatar.url isActive")
    .populate("leadId", "customerName status inquiryType assignedAgent")
    .populate("propertyId", "title referenceCode propertyType assignedAgent location")
    .populate("rescheduledFrom", "scheduledAt status")
    .populate("rescheduledTo", "scheduledAt status")
    .populate("statusHistory.by", "name")
    .populate("notes.author", "name")
    .populate("createdBy", "name");

// ---------- Clash check (overlap query) ----------
// Two visits overlap when one starts before the other ends AND ends after the other starts:
//     existing.scheduledAt < new.end   AND   existing.endsAt > new.start
// Only open visits (pending/confirmed) of the SAME agent count.
export const findClashes = ({ agencyId, agentId, start, end, excludeId }) =>
  Appointment.find({
    agencyId,
    assignedAgent: agentId,
    status: { $in: OPEN_APPOINTMENT_STATUSES },
    scheduledAt: { $lt: end },
    endsAt: { $gt: start },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  })
    .select("scheduledAt endsAt customerName")
    .sort({ scheduledAt: 1 })
    .limit(5);

// A clash is a WARNING: the API answers 409 (code CLASH) until the Admin sends allowClash: true
export const assertNoClash = async ({ agencyId, agentId, start, durationMinutes, excludeId, allowClash }) => {
  if (allowClash) return;
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const clashes = await findClashes({ agencyId, agentId, start, end, excludeId });
  if (clashes.length > 0) {
    const error = new AppError(
      "This agent already has a visit at that time.",
      409,
      clashes.map((c) => ({ field: "scheduledAt", message: `${formatPk(c.scheduledAt)} with ${c.customerName}` }))
    );
    error.code = "CLASH";
    throw error;
  }
};

// ---------- Status changes ----------
export const moveStatus = (appointment, to, actor, note) => {
  if (!canMove(appointment.status, to)) {
    throw new AppError(`A ${appointment.status} visit can't be ${to === "rescheduled" ? "rescheduled" : `marked ${to}`}`, 409);
  }
  appointment.statusHistory.push({ from: appointment.status, to, by: actor._id, at: new Date(), note });
  appointment.status = to;
  appointment.updatedBy = actor._id;
};

export const assertOpen = (appointment) => {
  if (!OPEN_APPOINTMENT_STATUSES.includes(appointment.status)) {
    throw new AppError(`This visit is ${appointment.status}; it can't be changed any more`, 409);
  }
};
