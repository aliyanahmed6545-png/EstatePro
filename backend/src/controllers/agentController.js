import User from "../models/User.js";
import Appointment, { OPEN_APPOINTMENT_STATUSES } from "../models/Appointment.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { containsRegex } from "../utils/regex.js";
import { isValidId } from "../validators/userValidators.js";
import { listingCountsFor, leadCountsFor, changeUserStatus, deleteUserAccount } from "../services/agentService.js";
import { saveAvatar, clearAvatar } from "../services/avatarService.js";

// Module 5 — Agents are User records with role "agent" (no separate Agent collection).
// Every query has { agencyId, role: "agent" }, so these routes can never reach admins
// or users of another agency.

const findAgencyAgent = async (req) => {
  if (!isValidId(req.params.id)) throw new AppError("Agent not found", 404);
  const agent = await User.findOne({ _id: req.params.id, agencyId: req.agencyId, role: "agent" });
  if (!agent) throw new AppError("Agent not found", 404);
  return agent;
};

// Copy only the sent agentProfile keys onto the user (undefined = clear that field)
const applyProfile = (user, profile = {}) => {
  if (!user.agentProfile) user.agentProfile = {};
  for (const [key, value] of Object.entries(profile)) {
    user.set(`agentProfile.${key}`, value === null ? undefined : value);
  }
};

const withCounts = async (agencyId, agent) => {
  const [counts, leads, openVisits] = await Promise.all([
    listingCountsFor(agencyId, [agent._id]),
    leadCountsFor(agencyId, [agent._id]),
    Appointment.countDocuments({ agencyId, assignedAgent: agent._id, status: { $in: OPEN_APPOINTMENT_STATUSES } }), // Module 7
  ]);
  return { ...agent.toJSON(), listingCounts: counts.get(String(agent._id)), leadCounts: leads.get(String(agent._id)), visitCounts: { open: openVisits } };
};

// ---------- Admin ----------

// GET /api/agents?search=&status=&area=&publicationStatus=&page=&limit=
export const listAgents = asyncHandler(async (req, res) => {
  const { search, status, area, publicationStatus, page, limit } = req.validatedQuery;

  const filter = { agencyId: req.agencyId, role: "agent" };
  if (status) filter.isActive = status === "active";
  if (area) filter["agentProfile.areasCovered"] = containsRegex(area);
  if (publicationStatus === "draft") {
    // older agents may have no profile yet: they count as draft
    filter["agentProfile.publicationStatus"] = { $nin: ["published", "archived"] };
  } else if (publicationStatus) {
    filter["agentProfile.publicationStatus"] = publicationStatus;
  }
  if (search) {
    const pattern = containsRegex(search);
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }

  const [agents, total] = await Promise.all([
    User.find(filter).sort({ isActive: -1, name: 1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);

  // one aggregation for the whole page instead of one count per agent
  const ids = agents.map((a) => a._id);
  const [counts, leads] = await Promise.all([listingCountsFor(req.agencyId, ids), leadCountsFor(req.agencyId, ids)]);

  res.json({
    success: true,
    agents: agents.map((a) => ({ ...a.toJSON(), listingCounts: counts.get(String(a._id)), leadCounts: leads.get(String(a._id)) })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

// GET /api/agents/:id
export const getAgent = asyncHandler(async (req, res) => {
  const agent = await findAgencyAgent(req);
  res.json({ success: true, agent: await withCounts(req.agencyId, agent) });
});

// POST /api/agents   { name, email, phone?, password, agentProfile? }
export const createAgent = asyncHandler(async (req, res) => {
  const { name, email, phone, password, agentProfile } = req.body;
  const agent = new User({
    agencyId: req.agencyId, // from the logged-in Admin
    name,
    email,
    phone: phone ?? undefined,
    role: "agent", // always: this endpoint can't create admins
  });
  applyProfile(agent, agentProfile);
  await agent.setPassword(password);
  await agent.save(); // the slug is made automatically (User pre-validate)
  res.status(201).json({ success: true, agent: await withCounts(req.agencyId, agent) });
});

// PATCH /api/agents/:id   { name?, email?, phone?, agentProfile? }
export const updateAgent = asyncHandler(async (req, res) => {
  const agent = await findAgencyAgent(req);
  const { name, email, phone, agentProfile } = req.body;
  if (name !== undefined) agent.name = name;
  if (email !== undefined) agent.email = email;
  if (phone !== undefined) agent.phone = phone ?? undefined;
  applyProfile(agent, agentProfile);
  await agent.save();
  res.json({ success: true, agent: await withCounts(req.agencyId, agent) });
});

// PATCH /api/agents/:id/status   { isActive, reassignTo? }
export const updateAgentStatus = asyncHandler(async (req, res) => {
  const agent = await findAgencyAgent(req);
  const { isActive, reassignTo } = req.body;
  const { moved, movedLeads, movedVisits } = await changeUserStatus({ user: agent, isActive, reassignTo, agencyId: req.agencyId, actor: req.user });
  res.json({ success: true, agent: await withCounts(req.agencyId, agent), moved, movedLeads, movedVisits });
});

// DELETE /api/agents/:id?reassignTo=<agentId>|unassigned
export const deleteAgent = asyncHandler(async (req, res) => {
  const agent = await findAgencyAgent(req);
  const { moved, movedLeads, movedVisits } = await deleteUserAccount({ user: agent, reassignTo: req.validatedQuery.reassignTo, agencyId: req.agencyId, actor: req.user });
  res.json({ success: true, message: `${agent.name} was deleted`, moved, movedLeads, movedVisits });
});

// ---------- Profile photo (Admin for any agent, or the agent for themselves) ----------

// POST /api/agents/:id/avatar (multipart, field "avatar") · DELETE /api/agents/:id/avatar
export const uploadAgentAvatar = asyncHandler(async (req, res) => {
  const agent = await saveAvatar(req, await findAgencyAgent(req));
  res.json({ success: true, agent: await withCounts(req.agencyId, agent) });
});
export const removeAgentAvatar = asyncHandler(async (req, res) => {
  const agent = await clearAvatar(await findAgencyAgent(req));
  res.json({ success: true, agent: await withCounts(req.agencyId, agent) });
});

// ---------- The agent themselves (/api/agents/me) ----------

// GET /api/agents/me — own profile + own listing counts
export const getMyAgentProfile = asyncHandler(async (req, res) => {
  if (!req.user.agentProfile?.slug) await req.user.save(); // older agents get their profile now
  res.json({ success: true, agent: await withCounts(req.agencyId, req.user) });
});

// PATCH /api/agents/me — only the whitelisted fields (the schema is .strict())
export const updateMyAgentProfile = asyncHandler(async (req, res) => {
  applyProfile(req.user, req.body);
  await req.user.save();
  res.json({ success: true, agent: await withCounts(req.agencyId, req.user) });
});

export const uploadMyAvatar = asyncHandler(async (req, res) => {
  const me = await saveAvatar(req, req.user);
  res.json({ success: true, agent: await withCounts(req.agencyId, me) });
});
export const removeMyAvatar = asyncHandler(async (req, res) => {
  const me = await clearAvatar(req.user);
  res.json({ success: true, agent: await withCounts(req.agencyId, me) });
});

// GET /api/agents/me/properties — same list as /api/properties, always limited to the caller
export const forceOwnListings = (req, res, next) => {
  req.validatedQuery.assignedAgent = String(req.user._id);
  next();
};
