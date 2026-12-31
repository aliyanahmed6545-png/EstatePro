import mongoose from "mongoose";
import ActivityLog from "../models/ActivityLog.js";
import asyncHandler from "../utils/asyncHandler.js";
import { adminDashboard, agentDashboard, buildReports } from "../services/dashboardService.js";
import { pkDayStart, DAY_MS } from "../utils/pkTime.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/dashboard/admin (Admin)
export const getAdminDashboard = asyncHandler(async (req, res) => {
  res.json({ success: true, dashboard: await adminDashboard(req.agencyId) });
});

// GET /api/dashboard/agent (Agent) — the agent id comes from the login cookie, never from the request
export const getAgentDashboard = asyncHandler(async (req, res) => {
  res.json({ success: true, dashboard: await agentDashboard(req.agencyId, req.user._id) });
});

// GET /api/reports?from=&to= (Admin)
export const getReports = asyncHandler(async (req, res) => {
  res.json({ success: true, reports: await buildReports(req.agencyId, req.validatedQuery) });
});

// GET /api/activity (Admin) — filters: entityType, action, actor, from, to, search
export const listActivity = asyncHandler(async (req, res) => {
  const { entityType, action, actor, from, to, search, page, limit } = req.validatedQuery;
  const filter = { agencyId: req.agencyId };
  if (entityType) filter.entityType = entityType;
  if (action) filter.action = action;
  if (actor) filter.actor = new mongoose.Types.ObjectId(actor);
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = pkDayStart(from);
    if (to) filter.createdAt.$lt = new Date(pkDayStart(to).getTime() + DAY_MS);
  }
  if (search) filter.summary = new RegExp(escapeRegex(search), "i");

  const [activities, total] = await Promise.all([
    ActivityLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ActivityLog.countDocuments(filter),
  ]);
  res.json({ success: true, activities, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
});
