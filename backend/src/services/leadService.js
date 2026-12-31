import Lead from "../models/Lead.js";
import Property, { isPlotType } from "../models/Property.js";
import User from "../models/User.js";
import Project from "../models/Project.js";
import ProjectUnit from "../models/ProjectUnit.js";
import { unitTitle } from "./projectService.js";
import AppError from "../utils/AppError.js";
import { normalizePhone } from "../utils/phone.js";
import { isValidId } from "../validators/userValidators.js";
import { deleteImage } from "./imageService.js";

// ---------- Access ----------
// Admin → every lead of the agency. Agent → only leads assigned to them.
export const leadScope = (req) =>
  req.user.role === "agent" ? { agencyId: req.agencyId, assignedAgent: req.user._id } : { agencyId: req.agencyId };

// 404 (not 403) for someone else's lead: it doesn't even confirm the lead exists
export const findAccessibleLead = async (req) => {
  if (!isValidId(req.params.id)) throw new AppError("Lead not found", 404);
  const lead = await Lead.findOne({ _id: req.params.id, ...leadScope(req) });
  if (!lead) throw new AppError("Lead not found", 404);
  return lead;
};

// Full lead for the dashboard, with names instead of bare ids
export const loadLeadForStaff = (id) =>
  Lead.findById(id)
    .populate("assignedAgent", "name phone avatar.url isActive")
    .populate("propertyId", "title referenceCode slug propertyType purpose publicationStatus price priceOnRequest assignedAgent")
    .populate("createdListingId", "title referenceCode propertyType")
    .populate("projectId", "projectName slug publicationStatus") // Module 9
    .populate("projectUnitId", "referenceCode unitNumber unitType slug publicationStatus assignedAgent")
    .populate("notes.author", "name")
    .populate("statusHistory.by", "name")
    .populate("createdBy", "name");

// ---------- What a lead is about ----------
// A property / plot (propertyId or EP code), a project unit (projectUnitId or EP code) or a whole
// project (projectId or slug). Everything is searched INSIDE this agency; from the website it must
// also be published (a unit: the unit AND its project). The inquiry type comes from what was found,
// so the customer can't mislabel it.
// Returns { property, unit, project, inquiryType, snapshot, links, assignee }
//   links    → { propertyId, projectId, projectUnitId } to store on the lead
//   assignee → the record whose agent takes the lead automatically (property or unit)
const notFound = (field) => new AppError("This listing was not found", 404, [{ field, message: "Listing not found" }]);

export const resolveListing = async ({ agencyId, referenceCode, propertyId, projectUnitId, projectId, projectSlug, publishedOnly }) => {
  const none = { property: null, unit: null, project: null, inquiryType: null, snapshot: undefined, links: { propertyId: null, projectId: null, projectUnitId: null }, assignee: null };
  const published = publishedOnly ? { publicationStatus: "published" } : {};

  // 1. Property or standalone plot
  if (propertyId || referenceCode) {
    const filter = { agencyId, ...published, ...(propertyId ? { _id: propertyId } : { referenceCode }) };
    const property = await Property.findOne(filter).select("referenceCode title propertyType assignedAgent");
    if (property) {
      return {
        ...none,
        property,
        inquiryType: isPlotType(property.propertyType) ? "standalone_plot" : "property",
        snapshot: { referenceCode: property.referenceCode, title: property.title },
        links: { ...none.links, propertyId: property._id },
        assignee: property,
      };
    }
    if (propertyId) throw notFound("propertyId");
  }

  // 2. Project unit (EP codes come from one counter, so a code is a property OR a unit, never both)
  if (projectUnitId || referenceCode) {
    const unit = await ProjectUnit.findOne({ agencyId, ...published, ...(projectUnitId ? { _id: projectUnitId } : { referenceCode }) }).select(
      "referenceCode unitNumber unitType projectId assignedAgent"
    );
    const project = unit && (await Project.findOne({ _id: unit.projectId, agencyId, ...published }).select("projectName slug"));
    if (!unit || !project) throw notFound(projectUnitId ? "projectUnitId" : "referenceCode");
    return {
      ...none,
      unit,
      project,
      inquiryType: "project_unit",
      snapshot: { referenceCode: unit.referenceCode, title: unitTitle(unit, project) },
      links: { ...none.links, projectId: project._id, projectUnitId: unit._id },
      assignee: unit,
    };
  }

  // 3. A whole project
  if (projectId || projectSlug) {
    const project = await Project.findOne({ agencyId, ...published, ...(projectId ? { _id: projectId } : { slug: projectSlug }) }).select("projectName slug");
    if (!project) throw notFound(projectId ? "projectId" : "projectSlug");
    return { ...none, project, inquiryType: "project", snapshot: { title: project.projectName }, links: { ...none.links, projectId: project._id } };
  }

  return none;
};

// The listing's agent takes the lead automatically, if they are still an active agent
export const autoAgentFor = async (property, agencyId) => {
  if (!property?.assignedAgent) return null;
  const ok = await User.exists({ _id: property.assignedAgent, agencyId, role: "agent", isActive: true });
  return ok ? property.assignedAgent : null;
};

// ---------- Create ----------
// Every lead (website or staff) is created here, so the rules are the same everywhere:
// normalized phone, repeat-customer flag, first row of the status timeline.
export const createLead = async ({ agencyId, data, actor = null }) => {
  const phoneNormalized = normalizePhone(data.phone);
  const isRepeat = Boolean(await Lead.exists({ agencyId, phoneNormalized }));

  return Lead.create({
    ...data,
    agencyId, // from the server (website: configured agency; staff: logged-in user)
    phoneNormalized,
    isRepeat,
    status: "new",
    statusHistory: [{ from: null, to: "new", by: actor?._id ?? null, at: new Date() }],
    createdBy: actor?._id ?? null,
    updatedBy: actor?._id ?? null,
  });
};

// Website double-submit / spam: same phone asking about the same thing within 10 minutes
// is treated as the SAME inquiry (no second lead).
export const isRecentDuplicate = ({ agencyId, phone, inquiryType, propertyId, projectId, projectUnitId }) =>
  Lead.exists({
    agencyId,
    phoneNormalized: normalizePhone(phone),
    inquiryType,
    propertyId: propertyId ?? null,
    projectId: projectId ?? null,
    projectUnitId: projectUnitId ?? null,
    createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
  });

// ---------- Status ----------
// Changing the status ALWAYS adds a timeline row (who, from, to, when)
export const applyStatusChange = (lead, status, actor) => {
  if (lead.status === status) throw new AppError(`The lead is already "${status.replace("_", " ")}"`, 400);
  lead.statusHistory.push({ from: lead.status, to: status, by: actor._id, at: new Date() });
  lead.status = status;
};

// ---------- Delete ----------
export const deleteLeadImages = async (lead) => {
  const images = [...(lead.listingRequestDetails?.images ?? []), ...(lead.constructionDetails?.images ?? [])];
  await Promise.all(images.map((img) => deleteImage(img.publicId)));
};
