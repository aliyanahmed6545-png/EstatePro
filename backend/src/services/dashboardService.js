import Property, { AVAILABILITY_STATUSES } from "../models/Property.js";
import Project, { PROJECT_STATUSES } from "../models/Project.js";
import ProjectUnit from "../models/ProjectUnit.js";
import Lead, { LEAD_STATUSES, INQUIRY_TYPES, LEAD_SOURCES } from "../models/Lead.js";
import Appointment, { APPOINTMENT_STATUSES, OPEN_APPOINTMENT_STATUSES } from "../models/Appointment.js";
import User from "../models/User.js";
import ActivityLog from "../models/ActivityLog.js";
import AppError from "../utils/AppError.js";
import { TIMEZONE, pkToday, pkDayStart, todayRange, pkMonthStart, addMonths, monthsBetween, monthLabel, DAY_MS } from "../utils/pkTime.js";

// Module 8 — every number on the dashboards and reports comes from MongoDB, here.
//
// Aggregation pipeline = a list of stages; documents flow through them in order:
//   $match   → keep only matching documents (like find's filter). ALWAYS first, with agencyId, so indexes are used.
//   $group   → put documents into buckets by a key (_id) and compute per bucket ($sum: 1 counts them)
//   $count   → one number: how many documents reached this stage
//   $sort    → order the results
//   $project → choose / rename / compute the output fields
//   $facet   → run several sub-pipelines over the SAME matched documents in ONE database round trip
//   $lookup  → join: bring in matching documents from another collection (e.g. the agent's name)
//
// NOTE: aggregate() does NOT convert strings to ObjectIds like find() does, so agencyId / user ids
// must already be ObjectIds (req.agencyId and req.user._id are, because they come from the User document).

const CLOSED_LEAD = ["converted", "not_interested", "lost"];
const notArchived = { publicationStatus: { $ne: "archived" } };

// [{ _id: "sold", count: 3 }, …] → { available: 0, sold: 3, … } with every key present (0 when missing)
const toCounts = (rows, keys) => {
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const r of rows) if (r._id != null) out[r._id] = (out[r._id] ?? 0) + r.count;
  return out;
};
const first = (rows, key = "n") => rows?.[0]?.[key] ?? 0;
const countBy = (field) => [{ $group: { _id: `$${field}`, count: { $sum: 1 } } }];

// Inquiries per Karachi month: $dateToString with timezone turns each UTC createdAt into "2026-12"
// as seen in Pakistan (a lead at 21:00 UTC on 30 Nov is already 1 Dec in Karachi).
const monthlyStages = [
  { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: TIMEZONE } }, count: { $sum: 1 } } },
  { $sort: { _id: 1 } },
];
const fillMonths = (rows, fromYm, toYm) => {
  const map = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  return monthsBetween(fromYm, toYm).map((month) => ({ month, label: monthLabel(month), count: map[month] ?? 0 }));
};

const leadListFields = "customerName phone phoneNormalized inquiryType source status assignedAgent listingSnapshot constructionDetails.requestedService createdAt";

// =====================================================================================
// ADMIN DASHBOARD — the whole agency
// =====================================================================================
export const adminDashboard = async (agencyId) => {
  const now = new Date();
  const today = todayRange(now);
  const monthStart = pkMonthStart(now);
  const thisMonth = pkToday(now).slice(0, 7);
  const trendFrom = addMonths(thisMonth, -5); // last 6 months including this one

  const [propertyFacet, unitFacet, projectCount, agentRows, leadFacet, apptFacet, todayVisits, latestLeads, recentActivity] = await Promise.all([
    // $facet: three answers from one pass over this agency's (non-archived) properties
    Property.aggregate([
      { $match: { agencyId, ...notArchived } },
      { $facet: { total: [{ $count: "n" }], byAvailability: countBy("availabilityStatus"), published: [{ $match: { publicationStatus: "published" } }, { $count: "n" }] } },
    ]),
    ProjectUnit.aggregate([
      { $match: { agencyId, ...notArchived } },
      {
        $facet: {
          byAvailability: countBy("availabilityStatus"),
          // projects that still have at least one available unit
          projectsWithAvailable: [{ $match: { availabilityStatus: "available" } }, { $group: { _id: "$projectId" } }, { $count: "n" }],
        },
      },
    ]),
    Project.countDocuments({ agencyId, ...notArchived }),
    User.aggregate([{ $match: { agencyId, role: "agent" } }, ...countBy("isActive")]),
    Lead.aggregate([
      { $match: { agencyId } },
      {
        $facet: {
          byStatus: countBy("status"),
          newUnassigned: [{ $match: { status: "new", assignedAgent: null } }, { $count: "n" }],
          openUnassigned: [{ $match: { status: { $nin: CLOSED_LEAD }, assignedAgent: null } }, { $count: "n" }],
          constructionThisMonth: [{ $match: { inquiryType: "construction_service", createdAt: { $gte: monthStart } } }, { $count: "n" }],
          monthly: [{ $match: { createdAt: { $gte: pkDayStart(`${trendFrom}-01`) } } }, ...monthlyStages],
        },
      },
    ]),
    Appointment.aggregate([
      { $match: { agencyId } },
      {
        $facet: {
          pending: [{ $match: { status: "pending" } }, { $count: "n" }],
          today: [{ $match: { scheduledAt: { $gte: today.start, $lt: today.end }, status: { $ne: "rescheduled" } } }, { $count: "n" }],
        },
      },
    ]),
    Appointment.find({ agencyId, scheduledAt: { $gte: today.start, $lt: today.end }, status: { $nin: ["rescheduled", "cancelled"] } })
      .select("customerName scheduledAt status listingSnapshot locationNote assignedAgent")
      .populate("assignedAgent", "name")
      .sort({ scheduledAt: 1 })
      .limit(10)
      .lean(),
    Lead.find({ agencyId }).select(leadListFields).populate("assignedAgent", "name").sort({ createdAt: -1 }).limit(6).lean(),
    ActivityLog.find({ agencyId }).sort({ createdAt: -1 }).limit(8).lean(),
  ]);

  const props = propertyFacet[0];
  const units = unitFacet[0];
  const leads = leadFacet[0];
  const appts = apptFacet[0];
  const agents = toCounts(agentRows, ["true", "false"]); // _id is true/false → keys "true"/"false"
  const leadsByStatus = toCounts(leads.byStatus, LEAD_STATUSES);

  return {
    generatedAt: now,
    properties: { total: first(props.total), published: first(props.published), ...toCounts(props.byAvailability, AVAILABILITY_STATUSES) },
    projects: { total: projectCount },
    units: { ...toCounts(units.byAvailability, AVAILABILITY_STATUSES), projectsWithAvailable: first(units.projectsWithAvailable) },
    agents: { active: agents.true, inactive: agents.false },
    leads: {
      new: leadsByStatus.new,
      newUnassigned: first(leads.newUnassigned),
      openUnassigned: first(leads.openUnassigned),
      byStatus: leadsByStatus,
      constructionThisMonth: first(leads.constructionThisMonth),
    },
    appointments: { pending: first(appts.pending), today: first(appts.today) },
    monthlyInquiries: fillMonths(leads.monthly, trendFrom, thisMonth), // the current month is "so far"
    todayVisits,
    latestLeads,
    recentActivity,
  };
};

// =====================================================================================
// AGENT DASHBOARD — ONLY records assigned to this agent (assignedAgent = me in EVERY query)
// =====================================================================================
export const agentDashboard = async (agencyId, agentId) => {
  const now = new Date();
  const today = todayRange(now);
  const monthStart = pkMonthStart(now);
  const weekEnd = new Date(now.getTime() + 7 * DAY_MS);
  const mine = { agencyId, assignedAgent: agentId };

  const [propertyFacet, unitCount, leadFacet, apptFacet, todayVisits, upcomingVisits, followUpLeads, myProperties] = await Promise.all([
    Property.aggregate([{ $match: { ...mine, ...notArchived } }, { $facet: { total: [{ $count: "n" }], byAvailability: countBy("availabilityStatus") } }]),
    ProjectUnit.countDocuments({ ...mine, ...notArchived }),
    Lead.aggregate([
      { $match: mine },
      {
        $facet: {
          byStatus: countBy("status"),
          // converted this month = the status history has a move to "converted" since the 1st
          convertedThisMonth: [{ $match: { statusHistory: { $elemMatch: { to: "converted", at: { $gte: monthStart } } } } }, { $count: "n" }],
        },
      },
    ]),
    Appointment.aggregate([
      { $match: mine },
      {
        $facet: {
          upcoming: [{ $match: { status: { $in: OPEN_APPOINTMENT_STATUSES }, scheduledAt: { $gte: now, $lt: weekEnd } } }, { $count: "n" }],
          completedThisMonth: [{ $match: { status: "completed", scheduledAt: { $gte: monthStart } } }, { $count: "n" }],
          completedAllTime: [{ $match: { status: "completed" } }, { $count: "n" }],
        },
      },
    ]),
    Appointment.find({ ...mine, scheduledAt: { $gte: today.start, $lt: today.end }, status: { $nin: ["rescheduled", "cancelled"] } })
      .select("customerName customerPhone scheduledAt status listingSnapshot locationNote")
      .sort({ scheduledAt: 1 })
      .lean(),
    Appointment.find({ ...mine, status: { $in: OPEN_APPOINTMENT_STATUSES }, scheduledAt: { $gte: today.end, $lt: new Date(today.end.getTime() + 7 * DAY_MS) } })
      .select("customerName scheduledAt status listingSnapshot")
      .sort({ scheduledAt: 1 })
      .limit(6)
      .lean(),
    Lead.find({ ...mine, status: { $nin: CLOSED_LEAD } }).select(leadListFields).sort({ createdAt: -1 }).limit(6).lean(),
    Property.find({ ...mine, ...notArchived }).select("referenceCode title availabilityStatus publicationStatus price priceOnRequest purpose").sort({ updatedAt: -1 }).limit(4).lean(),
  ]);

  const props = propertyFacet[0];
  const leads = leadFacet[0];
  const appts = apptFacet[0];
  const byStatus = toCounts(leads.byStatus, LEAD_STATUSES);
  const open = LEAD_STATUSES.filter((s) => !CLOSED_LEAD.includes(s)).reduce((sum, s) => sum + byStatus[s], 0);

  return {
    generatedAt: now,
    properties: { total: first(props.total), ...toCounts(props.byAvailability, AVAILABILITY_STATUSES) },
    units: { total: unitCount },
    leads: { open, new: byStatus.new, byStatus, convertedThisMonth: first(leads.convertedThisMonth) },
    appointments: { upcomingWeek: first(appts.upcoming), completedThisMonth: first(appts.completedThisMonth), completedAllTime: first(appts.completedAllTime) },
    todayVisits,
    upcomingVisits,
    followUpLeads,
    myProperties,
  };
};

// =====================================================================================
// REPORTS (Admin) — ?from=YYYY-MM-DD&to=YYYY-MM-DD (Karachi days, both inclusive)
// Stock reports (properties, projects, units) are a snapshot of TODAY.
// Activity reports (leads, appointments) only count records created/scheduled inside the range.
// =====================================================================================
export const resolveRange = ({ from, to }) => {
  const toDay = to ?? pkToday();
  const fromDay = from ?? `${addMonths(toDay.slice(0, 7), -5)}-01`; // default: last 6 months
  const start = pkDayStart(fromDay);
  const end = new Date(pkDayStart(toDay).getTime() + DAY_MS); // exclusive: end of the "to" day
  if (end - start > 3 * 366 * DAY_MS) throw new AppError("Choose a range of 3 years or less", 400, [{ field: "from", message: "Range too long" }]);
  return { from: fromDay, to: toDay, start, end };
};

export const buildReports = async (agencyId, query) => {
  const range = resolveRange(query);
  const inRange = { $gte: range.start, $lt: range.end };

  const [propertyFacet, projectRows, unitFacet, leadFacet, apptFacet] = await Promise.all([
    Property.aggregate([
      { $match: { agencyId, ...notArchived } },
      {
        $facet: {
          // $group on TWO fields at once: one row per (type, availability) pair …
          byTypeAndStatus: [
            { $group: { _id: { type: "$propertyType", status: "$availabilityStatus" }, count: { $sum: 1 } } },
            // … then $group again by type, pushing the statuses into a list
            { $group: { _id: "$_id.type", total: { $sum: "$count" }, statuses: { $push: { k: "$_id.status", v: "$count" } } } },
            { $sort: { total: -1 } },
            { $project: { _id: 0, type: "$_id", total: 1, statuses: { $arrayToObject: "$statuses" } } },
          ],
          byPublication: countBy("publicationStatus"),
        },
      },
    ]),
    Project.aggregate([{ $match: { agencyId, ...notArchived } }, ...countBy("status")]),
    ProjectUnit.aggregate([{ $match: { agencyId, ...notArchived } }, { $facet: { byAvailability: countBy("availabilityStatus"), byType: countBy("unitType") } }]),
    Lead.aggregate([
      { $match: { agencyId, createdAt: inRange } },
      {
        $facet: {
          total: [{ $count: "n" }],
          byStatus: countBy("status"),
          byType: countBy("inquiryType"),
          bySource: countBy("source"),
          monthly: monthlyStages,
          // Leads per agent: $group by agent, then $lookup the agent's name from the users collection
          perAgent: [
            { $group: { _id: "$assignedAgent", total: { $sum: 1 }, converted: { $sum: { $cond: [{ $eq: ["$status", "converted"] }, 1, 0] } } } },
            { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "agent", pipeline: [{ $project: { name: 1, isActive: 1 } }] } },
            { $project: { _id: 0, agentId: "$_id", name: { $ifNull: [{ $first: "$agent.name" }, "Not assigned"] }, isActive: { $first: "$agent.isActive" }, total: 1, converted: 1 } },
            { $sort: { total: -1 } },
          ],
        },
      },
    ]),
    Appointment.aggregate([
      { $match: { agencyId, scheduledAt: inRange } },
      {
        $facet: {
          total: [{ $count: "n" }],
          byStatus: countBy("status"),
          perAgent: [
            { $group: { _id: "$assignedAgent", total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } } } },
            { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "agent", pipeline: [{ $project: { name: 1 } }] } },
            { $project: { _id: 0, agentId: "$_id", name: { $ifNull: [{ $first: "$agent.name" }, "Unknown"] }, total: 1, completed: 1 } },
            { $sort: { total: -1 } },
          ],
        },
      },
    ]),
  ]);

  const props = propertyFacet[0];
  const units = unitFacet[0];
  const leads = leadFacet[0];
  const appts = apptFacet[0];
  const apptByStatus = toCounts(appts.byStatus, APPOINTMENT_STATUSES);
  const decided = apptByStatus.completed + apptByStatus.cancelled;
  const leadsByStatus = toCounts(leads.byStatus, LEAD_STATUSES);
  const leadTotal = first(leads.total);

  return {
    range: { from: range.from, to: range.to, timezone: TIMEZONE },
    properties: {
      byTypeAndStatus: props.byTypeAndStatus.map((r) => ({ ...r, statuses: { ...toCounts([], AVAILABILITY_STATUSES), ...r.statuses } })),
      byPublication: toCounts(props.byPublication, ["draft", "published"]),
    },
    projects: { byStatus: toCounts(projectRows, PROJECT_STATUSES) },
    units: { byAvailability: toCounts(units.byAvailability, AVAILABILITY_STATUSES), byType: units.byType.map((r) => ({ type: r._id, count: r.count })).sort((a, b) => b.count - a.count) },
    leads: {
      total: leadTotal,
      byStatus: leadsByStatus,
      byType: toCounts(leads.byType, INQUIRY_TYPES),
      bySource: toCounts(leads.bySource, LEAD_SOURCES),
      conversionRate: leadTotal ? Math.round((leadsByStatus.converted / leadTotal) * 1000) / 10 : 0, // %
      monthly: fillMonths(leads.monthly, range.from.slice(0, 7), range.to.slice(0, 7)),
      perAgent: leads.perAgent,
    },
    appointments: {
      total: first(appts.total),
      byStatus: apptByStatus,
      completionRate: decided ? Math.round((apptByStatus.completed / decided) * 1000) / 10 : 0, // completed ÷ (completed + cancelled)
      perAgent: appts.perAgent,
    },
  };
};
