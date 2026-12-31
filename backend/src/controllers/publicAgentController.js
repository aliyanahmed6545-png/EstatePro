import User from "../models/User.js";
import Property from "../models/Property.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { containsRegex } from "../utils/regex.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { toPublicCard } from "./publicPropertyController.js";

// Module 5 — public agent pages. Visible only when: role agent + active + profile published.
const publicFilter = (agencyId) => ({
  agencyId,
  role: "agent",
  isActive: true,
  "agentProfile.publicationStatus": "published",
});

// Only these fields may leave the server (an ALLOWLIST: new private fields stay private by default).
// Phone and email appear only if the agent/admin switched them on.
const toPublicAgent = (u) => ({
  name: u.name,
  slug: u.agentProfile.slug,
  avatarUrl: u.avatar?.url ?? null,
  designation: u.agentProfile.designation ?? null,
  bio: u.agentProfile.bio ?? null,
  specialties: u.agentProfile.specialties ?? [],
  areasCovered: u.agentProfile.areasCovered ?? [],
  whatsappNumber: u.agentProfile.whatsappNumber ?? null,
  phone: u.agentProfile.showPhone ? u.phone ?? null : null,
  email: u.agentProfile.showEmail ? u.email : null,
});

// GET /api/public/agents?area=&page=&limit=
export const listPublicAgents = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  const { area, page, limit } = req.validatedQuery;
  const filter = publicFilter(agency._id);
  if (area) filter["agentProfile.areasCovered"] = containsRegex(area);

  const [agents, total] = await Promise.all([
    User.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  res.json({
    success: true,
    agents: agents.map(toPublicAgent),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

// GET /api/public/agents/:slug — profile + their published listings (newest 12)
export const getPublicAgent = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  const slug = String(req.params.slug).toLowerCase().slice(0, 120);
  const agent = await User.findOne({ ...publicFilter(agency._id), "agentProfile.slug": slug }).lean();
  if (!agent) throw new AppError("Agent not found", 404);

  const listings = await Property.find({ agencyId: agency._id, assignedAgent: agent._id, publicationStatus: "published" })
    .sort({ publishedAt: -1 })
    .limit(12)
    .lean();

  res.json({ success: true, agent: toPublicAgent(agent), listings: listings.map(toPublicCard) });
});
