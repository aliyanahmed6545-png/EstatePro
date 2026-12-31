import mongoose from "mongoose";
import Lead from "../models/Lead.js";
import Property from "../models/Property.js";
import Appointment from "../models/Appointment.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { containsRegex } from "../utils/regex.js";
import { normalizePhone } from "../utils/phone.js";
import { pageInfo } from "../services/propertyQueryService.js";
import { resolveActiveAgent } from "../services/agentService.js";
import {
  leadScope,
  findAccessibleLead,
  loadLeadForStaff,
  resolveListing,
  autoAgentFor,
  createLead as createLeadRecord,
  applyStatusChange,
  deleteLeadImages,
} from "../services/leadService.js";
import { toKarachiStart } from "../validators/leadValidators.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Builds the MongoDB filter from VALIDATED query values only (never req.query directly)
const buildLeadFilter = (query) => {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.inquiryType) filter.inquiryType = query.inquiryType;
  // A service only exists on construction inquiries, so choosing one also means that type
  if (query.requestedService) {
    filter.inquiryType = "construction_service";
    filter["constructionDetails.requestedService"] = query.requestedService;
  }
  if (query.source) filter.source = query.source;
  if (query.assignedAgent === "unassigned") filter.assignedAgent = null;
  else if (query.assignedAgent) filter.assignedAgent = new mongoose.Types.ObjectId(query.assignedAgent);

  // Dates are days in Pakistan time: from 00:00 of "from" up to (not including) 00:00 after "to"
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = toKarachiStart(query.from);
    if (query.to) filter.createdAt.$lt = new Date(toKarachiStart(query.to).getTime() + DAY_MS);
  }

  // One box searches name, phone and listing reference code
  if (query.search) {
    const or = [{ customerName: containsRegex(query.search) }, { "listingSnapshot.referenceCode": containsRegex(query.search) }];
    // Phone: "0300-123" → digits "300123", found inside "923001234567"
    let digits = query.search.replace(/\D/g, "");
    if (digits.startsWith("92")) digits = digits.slice(2);
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length >= 3) or.push({ phoneNormalized: containsRegex(digits) });
    filter.$or = or;
  }
  return filter;
};

const SORTS = { newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 }, updated: { updatedAt: -1, _id: -1 } };

// GET /api/leads?search=&status=&inquiryType=&source=&assignedAgent=&from=&to=&sort=&page=&limit=
export const listLeads = asyncHandler(async (req, res) => {
  const query = req.validatedQuery;
  // The access scope is applied LAST, so an Agent can't widen it with ?assignedAgent=someone-else
  const filter = { ...buildLeadFilter(query), ...leadScope(req) };
  const { status, ...withoutStatus } = filter;

  const [leads, total, counts] = await Promise.all([
    Lead.find(filter)
      .select("-notes -statusHistory -listingRequestDetails.images -constructionDetails.images")
      .sort(SORTS[query.sort])
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate("assignedAgent", "name avatar.url"),
    Lead.countDocuments(filter),
    // Aggregation: how many leads per status (same filters, any status) → the status chips
    //   $match → this user's leads with the other filters;  $group → one row per status
    Lead.aggregate([{ $match: withoutStatus }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  res.json({
    success: true,
    leads,
    statusCounts: Object.fromEntries(counts.map((c) => [c._id, c.count])),
    pagination: pageInfo(query.page, query.limit, total),
  });
});

// GET /api/leads/:id
export const getLead = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  res.json({ success: true, lead: await loadLeadForStaff(lead._id) });
});

// GET /api/leads/:id/history — the same customer's OTHER leads (matched by normalized phone).
// Uses the same access scope: an Agent sees only the earlier leads they are allowed to see.
export const getLeadHistory = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  const others = await Lead.find({ ...leadScope(req), phoneNormalized: lead.phoneNormalized, _id: { $ne: lead._id } })
    .select("customerName inquiryType source status listingSnapshot assignedAgent createdAt")
    .sort({ createdAt: -1 })
    .limit(50)
    .populate("assignedAgent", "name");
  res.json({ success: true, leads: others });
});

// POST /api/leads — staff record a WhatsApp / phone / walk-in inquiry
export const createLead = asyncHandler(async (req, res) => {
  const { propertyId, projectUnitId, projectId, assignedAgent, note, inquiryType: _ignored, ...fields } = req.body;
  // Same-agency check for whatever was chosen (property, project unit or project)
  const target = await resolveListing({ agencyId: req.agencyId, propertyId, projectUnitId, projectId });

  // An Agent's lead is always theirs. Admin: the chosen agent, or (not chosen) the listing's agent.
  let agentId;
  if (req.user.role === "agent") agentId = req.user._id;
  else if (assignedAgent !== undefined) agentId = await resolveActiveAgent(assignedAgent, req.agencyId);
  else agentId = await autoAgentFor(target.assignee, req.agencyId);

  const lead = await createLeadRecord({
    agencyId: req.agencyId,
    actor: req.user,
    data: {
      ...fields,
      inquiryType: target.inquiryType ?? "general_contact",
      ...target.links,
      listingSnapshot: target.snapshot,
      assignedAgent: agentId,
      notes: note ? [{ text: note, author: req.user._id }] : [],
    },
  });

  res.status(201).json({ success: true, lead: await loadLeadForStaff(lead._id) });
});

// PATCH /api/leads/:id — customer details; Admin may also link the listing created from a request
export const updateLead = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  const { createdListingId, ...fields } = req.body;

  if (createdListingId !== undefined) {
    if (req.user.role !== "admin") throw new AppError("Only an Admin can link a listing", 403);
    if (createdListingId !== null && !(await Property.exists({ _id: createdListingId, agencyId: req.agencyId }))) {
      throw new AppError("Listing not found", 404, [{ field: "createdListingId", message: "Listing not found" }]);
    }
    lead.createdListingId = createdListingId;
  }

  for (const [key, value] of Object.entries(fields)) lead.set(key, value);
  if (fields.phone) {
    lead.phoneNormalized = normalizePhone(fields.phone);
    // Repeat = an OLDER lead of this agency has the same number
    lead.isRepeat = Boolean(
      await Lead.exists({ agencyId: req.agencyId, phoneNormalized: lead.phoneNormalized, _id: { $ne: lead._id }, createdAt: { $lt: lead.createdAt } })
    );
  }
  lead.updatedBy = req.user._id;
  await lead.save();

  res.json({ success: true, lead: await loadLeadForStaff(lead._id) });
});

// PATCH /api/leads/:id/assign (Admin)   { assignedAgent: "<id>" | null }
export const assignLead = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  lead.assignedAgent = await resolveActiveAgent(req.body.assignedAgent, req.agencyId);
  lead.updatedBy = req.user._id;
  await lead.save();
  res.json({ success: true, lead: await loadLeadForStaff(lead._id) });
});

// PATCH /api/leads/:id/status   { status, note? }
export const updateLeadStatus = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  applyStatusChange(lead, req.body.status, req.user);
  if (req.body.note) lead.notes.push({ text: req.body.note, author: req.user._id });
  lead.updatedBy = req.user._id;
  await lead.save();
  res.json({ success: true, lead: await loadLeadForStaff(lead._id) });
});

// POST /api/leads/:id/notes   { text }
export const addLeadNote = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  lead.notes.push({ text: req.body.text, author: req.user._id });
  lead.updatedBy = req.user._id;
  await lead.save();
  res.status(201).json({ success: true, lead: await loadLeadForStaff(lead._id) });
});

// DELETE /api/leads/:id (Admin) — for spam and test entries; real leads are closed with a status
export const deleteLead = asyncHandler(async (req, res) => {
  const lead = await findAccessibleLead(req);
  // Module 7: visits keep a link to their lead, so a lead with visits stays (close it with a status)
  const visits = await Appointment.countDocuments({ agencyId: req.agencyId, leadId: lead._id });
  if (visits > 0) {
    throw new AppError(`This lead has ${visits} visit${visits === 1 ? "" : "s"}, so it can't be deleted. Set its status to "Lost" or "Not interested" instead.`, 409);
  }
  await Lead.deleteOne({ _id: lead._id });
  await deleteLeadImages(lead);
  res.json({ success: true, message: `Lead from ${lead.customerName} was deleted` });
});
