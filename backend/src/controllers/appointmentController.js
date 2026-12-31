import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import Lead from "../models/Lead.js";
import Property from "../models/Property.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { pageInfo } from "../services/propertyQueryService.js";
import { resolveActiveAgent } from "../services/agentService.js";
import { applyStatusChange, findAccessibleLead } from "../services/leadService.js";
import {
  appointmentScope,
  findAccessibleAppointment,
  loadAppointmentForStaff,
  assertNoClash,
  moveStatus,
  assertOpen,
  formatPk,
  todayPk,
} from "../services/appointmentService.js";
import { toKarachiStart } from "../validators/leadValidators.js";

const DAY_MS = 24 * 3600_000;

// The lead moves to "visit_scheduled" when a visit is booked, unless it is already further along
const LEAD_STATUSES_BEFORE_VISIT = ["new", "contacted", "interested"];
const markLeadVisitScheduled = (lead, actor) => {
  if (!LEAD_STATUSES_BEFORE_VISIT.includes(lead.status)) return false;
  applyStatusChange(lead, "visit_scheduled", actor);
  lead.updatedBy = actor._id;
  return true;
};

const sendAppointment = async (res, id, status = 200, extra = {}) =>
  res.status(status).json({ success: true, appointment: await loadAppointmentForStaff(id), ...extra });

// ---------- List ----------
// GET /api/appointments?view=today|upcoming|past|all&status=&assignedAgent=&leadId=&from=&to=&page=&limit=
export const listAppointments = asyncHandler(async (req, res) => {
  const q = req.validatedQuery;
  const now = new Date();
  const times = []; // conditions on scheduledAt, combined with $and
  let sort = { scheduledAt: 1, _id: 1 };

  if (q.view === "today") {
    const start = toKarachiStart(todayPk()); // midnight in Pakistan, as a UTC instant
    times.push({ scheduledAt: { $gte: start, $lt: new Date(start.getTime() + DAY_MS) } });
  } else if (q.view === "upcoming") {
    times.push({ scheduledAt: { $gte: now } });
  } else if (q.view === "past") {
    times.push({ scheduledAt: { $lt: now } });
    sort = { scheduledAt: -1, _id: -1 };
  }
  if (q.from) times.push({ scheduledAt: { $gte: toKarachiStart(q.from) } });
  if (q.to) times.push({ scheduledAt: { $lt: new Date(toKarachiStart(q.to).getTime() + DAY_MS) } });

  const filter = { ...(times.length ? { $and: times } : {}) };
  if (q.status) filter.status = q.status;
  if (q.leadId) filter.leadId = new mongoose.Types.ObjectId(q.leadId);
  if (q.assignedAgent) filter.assignedAgent = new mongoose.Types.ObjectId(q.assignedAgent);
  Object.assign(filter, appointmentScope(req)); // LAST: an agent can't widen it
  const { status, ...withoutStatus } = filter;

  const [appointments, total, counts] = await Promise.all([
    Appointment.find(filter)
      .select("-statusHistory -notes")
      .sort(sort)
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate("assignedAgent", "name avatar.url"),
    Appointment.countDocuments(filter),
    Appointment.aggregate([{ $match: withoutStatus }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  res.json({
    success: true,
    appointments,
    statusCounts: Object.fromEntries(counts.map((c) => [c._id, c.count])),
    pagination: pageInfo(q.page, q.limit, total),
  });
});

// GET /api/appointments/:id
export const getAppointment = asyncHandler(async (req, res) => {
  const appointment = await findAccessibleAppointment(req);
  await sendAppointment(res, appointment._id);
});

// GET /api/leads/:id/appointments — the visits of one lead (Agent: their own visits only)
export const listLeadAppointments = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  const appointments = await Appointment.find({ ...appointmentScope(req), leadId: lead._id })
    .select("scheduledAt durationMinutes status assignedAgent listingSnapshot rescheduledFrom")
    .sort({ scheduledAt: -1 })
    .populate("assignedAgent", "name");
  res.json({ success: true, appointments });
});

// ---------- Create (Admin) ----------
// POST /api/appointments  { leadId, scheduledAt, propertyId?, assignedAgent?, durationMinutes?, locationNote?, note?, allowClash? }
export const createAppointment = asyncHandler(async (req, res) => {
  const { leadId, propertyId, assignedAgent, scheduledAt, durationMinutes = 60, locationNote, note, allowClash } = req.body;

  // Every linked record must belong to THIS agency (ids from another agency → 404)
  const lead = await Lead.findOne({ _id: leadId, agencyId: req.agencyId });
  if (!lead) throw new AppError("Lead not found", 404, [{ field: "leadId", message: "Lead not found" }]);

  const listingId = propertyId === undefined ? lead.propertyId : propertyId;
  let property = null;
  if (listingId) {
    property = await Property.findOne({ _id: listingId, agencyId: req.agencyId }).select("referenceCode title");
    if (!property) throw new AppError("Listing not found", 404, [{ field: "propertyId", message: "Listing not found" }]);
  }

  const agentId = assignedAgent ?? lead.assignedAgent;
  if (!agentId) throw new AppError("Choose the agent who will show the property", 400, [{ field: "assignedAgent", message: "Choose an agent" }]);
  const agent = await resolveActiveAgent(agentId, req.agencyId);

  await assertNoClash({ agencyId: req.agencyId, agentId: agent, start: scheduledAt, durationMinutes, allowClash });

  const appointment = await Appointment.create({
    agencyId: req.agencyId,
    leadId: lead._id,
    propertyId: property?._id ?? null,
    // Module 9: no property chosen, but the lead is about a project unit / project → the visit is to that unit
    ...(!property && (lead.projectUnitId || lead.projectId) && { projectId: lead.projectId, projectUnitId: lead.projectUnitId }),
    listingSnapshot: property ? { referenceCode: property.referenceCode, title: property.title } : lead.projectId ? lead.listingSnapshot : undefined,
    assignedAgent: agent,
    customerName: lead.customerName,
    customerPhone: lead.phoneNormalized,
    scheduledAt,
    durationMinutes,
    locationNote: locationNote ?? "",
    status: "pending",
    statusHistory: [{ from: null, to: "pending", by: req.user._id, at: new Date() }],
    notes: note ? [{ text: note, author: req.user._id }] : [],
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  // Lead → Appointment link, the other way: the lead's status and timeline follow
  const leadMoved = markLeadVisitScheduled(lead, req.user);
  lead.notes.push({ text: `Visit scheduled for ${formatPk(scheduledAt)}`, author: req.user._id });
  await lead.save();

  await sendAppointment(res, appointment._id, 201, { leadStatusChanged: leadMoved });
});

// PATCH /api/appointments/:id (Admin) — agent, duration, place
export const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await findAccessibleAppointment(req);
  assertOpen(appointment);
  const { assignedAgent, durationMinutes, locationNote, allowClash } = req.body;

  if (assignedAgent !== undefined) appointment.assignedAgent = await resolveActiveAgent(assignedAgent, req.agencyId);
  if (durationMinutes !== undefined) appointment.durationMinutes = durationMinutes;
  if (locationNote !== undefined) appointment.locationNote = locationNote;

  if (assignedAgent !== undefined || durationMinutes !== undefined) {
    await assertNoClash({
      agencyId: req.agencyId,
      agentId: appointment.assignedAgent,
      start: appointment.scheduledAt,
      durationMinutes: appointment.durationMinutes,
      excludeId: appointment._id,
      allowClash,
    });
  }
  appointment.updatedBy = req.user._id;
  await appointment.save();
  await sendAppointment(res, appointment._id);
});

// ---------- Status actions ----------

// PATCH /api/appointments/:id/confirm  (Admin, or the assigned Agent)
export const confirmAppointment = asyncHandler(async (req, res) => {
  const appointment = await findAccessibleAppointment(req);
  moveStatus(appointment, "confirmed", req.user, req.body.note);
  await appointment.save();
  await sendAppointment(res, appointment._id);
});

// PATCH /api/appointments/:id/reschedule (Admin)  { scheduledAt, durationMinutes?, reason?, allowClash? }
// The old visit is kept as "rescheduled" (history stays true); a NEW pending visit is created and linked.
export const rescheduleAppointment = asyncHandler(async (req, res) => {
  const old = await findAccessibleAppointment(req);
  const { scheduledAt, durationMinutes = old.durationMinutes, reason, allowClash } = req.body;
  assertOpen(old);
  await assertNoClash({ agencyId: req.agencyId, agentId: old.assignedAgent, start: scheduledAt, durationMinutes, excludeId: old._id, allowClash });

  moveStatus(old, "rescheduled", req.user, reason ?? `Moved to ${formatPk(scheduledAt)}`);
  const next = new Appointment({
    agencyId: old.agencyId,
    leadId: old.leadId,
    propertyId: old.propertyId,
    projectId: old.projectId,
    projectUnitId: old.projectUnitId,
    listingSnapshot: old.listingSnapshot,
    assignedAgent: old.assignedAgent,
    customerName: old.customerName,
    customerPhone: old.customerPhone,
    scheduledAt,
    durationMinutes,
    locationNote: old.locationNote,
    status: "pending",
    statusHistory: [{ from: null, to: "pending", by: req.user._id, at: new Date(), note: `Rescheduled from ${formatPk(old.scheduledAt)}${reason ? ` — ${reason}` : ""}` }],
    rescheduledFrom: old._id,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });
  old.rescheduledTo = next._id;
  await next.save();
  await old.save();
  await Lead.updateOne(
    { _id: old.leadId, agencyId: req.agencyId },
    { $push: { notes: { text: `Visit moved from ${formatPk(old.scheduledAt)} to ${formatPk(scheduledAt)}`, author: req.user._id, createdAt: new Date() } } }
  );

  await sendAppointment(res, next._id, 201);
});

// PATCH /api/appointments/:id/cancel (Admin)  { reason }
export const cancelAppointment = asyncHandler(async (req, res) => {
  const appointment = await findAccessibleAppointment(req);
  moveStatus(appointment, "cancelled", req.user, req.body.reason);
  appointment.cancelReason = req.body.reason;
  await appointment.save();
  await Lead.updateOne(
    { _id: appointment.leadId, agencyId: req.agencyId },
    { $push: { notes: { text: `Visit on ${formatPk(appointment.scheduledAt)} cancelled: ${req.body.reason}`, author: req.user._id, createdAt: new Date() } } }
  );
  await sendAppointment(res, appointment._id);
});

// PATCH /api/appointments/:id/complete (Admin, or the assigned Agent)  { outcomeNotes, leadStatus? }
export const completeAppointment = asyncHandler(async (req, res) => {
  const appointment = await findAccessibleAppointment(req);
  const { outcomeNotes, leadStatus } = req.body;

  const lead = await Lead.findOne({ _id: appointment.leadId, agencyId: req.agencyId });
  // An Agent may move the lead on only if that lead is theirs too
  if (leadStatus && req.user.role === "agent" && String(lead?.assignedAgent) !== String(req.user._id)) {
    throw new AppError("You can't change the status of a lead that isn't assigned to you", 403);
  }

  moveStatus(appointment, "completed", req.user, outcomeNotes);
  appointment.outcomeNotes = outcomeNotes;
  await appointment.save();

  if (lead) {
    if (leadStatus && leadStatus !== lead.status) applyStatusChange(lead, leadStatus, req.user);
    lead.notes.push({ text: `Visit on ${formatPk(appointment.scheduledAt)} done: ${outcomeNotes}`, author: req.user._id });
    lead.updatedBy = req.user._id;
    await lead.save();
  }
  await sendAppointment(res, appointment._id);
});

// POST /api/appointments/:id/notes (Admin, or the assigned Agent)  { text }
export const addAppointmentNote = asyncHandler(async (req, res) => {
  const appointment = await findAccessibleAppointment(req);
  appointment.notes.push({ text: req.body.text, author: req.user._id });
  appointment.updatedBy = req.user._id;
  await appointment.save();
  await sendAppointment(res, appointment._id, 201);
});
