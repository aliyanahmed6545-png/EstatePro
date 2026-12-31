import mongoose from "mongoose";
import User from "../models/User.js";
import Property, { PLOT_TYPES } from "../models/Property.js";
import Lead from "../models/Lead.js";
import ProjectUnit from "../models/ProjectUnit.js";
import Appointment, { OPEN_APPOINTMENT_STATUSES } from "../models/Appointment.js";
import AppError from "../utils/AppError.js";
import { deleteImage } from "./imageService.js";

// Shared agent rules, used by /api/agents, /api/users and /api/properties.

// An agent to assign listings to must be an ACTIVE user with role "agent" in the SAME agency.
// Returns the id, or null when agentId is null (= unassign).
export const resolveActiveAgent = async (agentId, agencyId, field = "assignedAgent") => {
  if (agentId === null || agentId === undefined) return null;
  const agent = await User.exists({ _id: agentId, agencyId, role: "agent", isActive: true });
  if (!agent) {
    throw new AppError("Choose an active agent of your agency", 400, [
      { field, message: "Choose an active agent of your agency" },
    ]);
  }
  return agent._id;
};

// How many listings each agent handles, in ONE database round trip (aggregation):
//   $match  → only this agency's listings assigned to these agents
//   $group  → one result per agent, counting all / plots / available
// Returns a Map: agentId (string) → { total, plots, properties, available }
export const listingCountsFor = async (agencyId, agentIds) => {
  const rows = await Property.aggregate([
    {
      $match: {
        agencyId: new mongoose.Types.ObjectId(String(agencyId)),
        assignedAgent: { $in: agentIds.map((id) => new mongoose.Types.ObjectId(String(id))) },
      },
    },
    {
      $group: {
        _id: "$assignedAgent",
        total: { $sum: 1 },
        plots: { $sum: { $cond: [{ $in: ["$propertyType", PLOT_TYPES] }, 1, 0] } },
        available: { $sum: { $cond: [{ $eq: ["$availabilityStatus", "available"] }, 1, 0] } },
      },
    },
  ]);
  // Module 9: project units assigned to these agents (same $match/$group idea), added to the totals
  const unitRows = await ProjectUnit.aggregate([
    { $match: { agencyId: new mongoose.Types.ObjectId(String(agencyId)), assignedAgent: { $in: agentIds.map((id) => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: "$assignedAgent", units: { $sum: 1 }, available: { $sum: { $cond: [{ $eq: ["$availabilityStatus", "available"] }, 1, 0] } } } },
  ]);
  const units = new Map(unitRows.map((r) => [String(r._id), r]));
  const counts = new Map();
  for (const id of agentIds) {
    const r = rows.find((x) => String(x._id) === String(id)) ?? { total: 0, plots: 0, available: 0 };
    const u = units.get(String(id)) ?? { units: 0, available: 0 };
    counts.set(String(id), { total: r.total + u.units, plots: r.plots, properties: r.total - r.plots, units: u.units, available: r.available + u.available });
  }
  return counts;
};

// How many leads each agent has (Module 6), same idea as listingCountsFor
export const leadCountsFor = async (agencyId, agentIds) => {
  const rows = await Lead.aggregate([
    {
      $match: {
        agencyId: new mongoose.Types.ObjectId(String(agencyId)),
        assignedAgent: { $in: agentIds.map((id) => new mongoose.Types.ObjectId(String(id))) },
      },
    },
    { $group: { _id: "$assignedAgent", total: { $sum: 1 }, open: { $sum: { $cond: [{ $in: ["$status", OPEN_STATUSES] }, 1, 0] } } } },
  ]);
  const counts = new Map(rows.map((r) => [String(r._id), { total: r.total, open: r.open }]));
  for (const id of agentIds) if (!counts.has(String(id))) counts.set(String(id), { total: 0, open: 0 });
  return counts;
};
const OPEN_STATUSES = ["new", "contacted", "interested", "visit_scheduled"];

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The agent is leaving (deactivated or deleted): their listings AND leads need a new owner first.
//   reassignTo undefined → 409 "choose first" (nothing changes)
//   reassignTo "<id>"    → everything moves to that active agent (updateMany)
//   reassignTo null      → everything becomes unassigned
// Returns { moved, movedLeads }; throws 409 when a choice is needed.
const handOverListings = async ({ user, reassignTo, agencyId, actor }) => {
  const [count, leadCount, visitCount] = await Promise.all([
    Promise.all([Property.countDocuments({ agencyId, assignedAgent: user._id }), ProjectUnit.countDocuments({ agencyId, assignedAgent: user._id })]).then(([a, b]) => a + b),
    Lead.countDocuments({ agencyId, assignedAgent: user._id }),
    Appointment.countDocuments({ agencyId, assignedAgent: user._id, status: { $in: OPEN_APPOINTMENT_STATUSES } }),
  ]);
  if (count === 0 && leadCount === 0 && visitCount === 0) return { moved: 0, movedLeads: 0, movedVisits: 0 };
  if (reassignTo === undefined) {
    const what = [count && plural(count, "assigned listing"), leadCount && plural(leadCount, "lead"), visitCount && plural(visitCount, "upcoming visit")]
      .filter(Boolean)
      .join(" and ");
    throw new AppError(
      `${user.name} still has ${what}. Choose another agent to take them over, or leave them unassigned.`,
      409,
      [{ field: "reassignTo", message: what }]
    );
  }
  if (reassignTo !== null && String(reassignTo) === String(user._id)) {
    throw new AppError("Choose a different agent to take over the listings", 400, [
      { field: "reassignTo", message: "Choose a different agent" },
    ]);
  }
  const target = await resolveActiveAgent(reassignTo, agencyId, "reassignTo");
  // Open visits need a real person: "unassigned" is not possible for them
  if (visitCount > 0 && target === null) {
    throw new AppError(`${user.name} has ${plural(visitCount, "upcoming visit")}. Choose another agent to take them over.`, 400, [
      { field: "reassignTo", message: "Upcoming visits need an agent" },
    ]);
  }
  // ONE command changes every matching record (instead of loading and saving each one)
  const update = { $set: { assignedAgent: target, updatedBy: actor._id } };
  const [listings, units, leads, visits] = await Promise.all([
    Property.updateMany({ agencyId, assignedAgent: user._id }, update),
    ProjectUnit.updateMany({ agencyId, assignedAgent: user._id }, update), // Module 9
    Lead.updateMany({ agencyId, assignedAgent: user._id }, update),
    // only open visits move; finished ones keep who actually did them
    Appointment.updateMany({ agencyId, assignedAgent: user._id, status: { $in: OPEN_APPOINTMENT_STATUSES } }, update),
  ]);
  return { moved: listings.modifiedCount + units.modifiedCount, movedLeads: leads.modifiedCount, movedVisits: visits.modifiedCount };
};

// Delete a user for good (Admin). Same listing rule as deactivate; their photo is removed from Cloudinary.
// Listings they CREATED stay (createdBy then shows no name). Module 6/7 will also check leads/appointments.
export const deleteUserAccount = async ({ user, reassignTo, agencyId, actor }) => {
  // An Admin can't delete themselves, so the agency always keeps at least one Admin
  if (user._id.equals(actor._id)) throw new AppError("You cannot delete your own account", 400);
  const result = user.role === "agent" ? await handOverListings({ user, reassignTo, agencyId, actor }) : { moved: 0, movedLeads: 0, movedVisits: 0 };
  await User.deleteOne({ _id: user._id, agencyId });
  if (user.avatar?.publicId) await deleteImage(user.avatar.publicId);
  return result;
};

export const changeUserStatus = async ({ user, isActive, reassignTo, agencyId, actor }) => {
  // The caller is an active Admin, so blocking self-deactivation also keeps one active Admin.
  if (user._id.equals(actor._id)) throw new AppError("You cannot change your own status", 400);

  let result = { moved: 0, movedLeads: 0, movedVisits: 0 };
  if (!isActive && user.isActive && user.role === "agent") {
    result = await handOverListings({ user, reassignTo, agencyId, actor });
  }

  user.isActive = isActive;
  await user.save(); // requireAuth checks isActive on every request, so this applies at once
  return { user, ...result };
};
