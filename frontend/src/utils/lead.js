// Lists and labels for leads. Values must match backend/src/models/Lead.js.
import { TIMEZONE } from "./format.js";
import { PROPERTY_TYPE_LABELS, PURPOSE_LABELS, formatArea } from "./property.js";

const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const LEAD_STATUS_LABELS = {
  new: "New",
  contacted: "Contacted",
  interested: "Interested",
  visit_scheduled: "Visit scheduled",
  converted: "Converted",
  not_interested: "Not interested",
  lost: "Lost",
};
// Chip colours from the dashboard design (New green, Contacted blue, Interested brass, Visit purple)
export const LEAD_STATUS_TONES = {
  new: "green",
  contacted: "blue",
  interested: "brass",
  visit_scheduled: "purple",
  converted: "green",
  not_interested: "gray",
  lost: "gray",
};
export const LEAD_STATUSES = Object.keys(LEAD_STATUS_LABELS);
export const LEAD_STATUS_OPTIONS = toOptions(LEAD_STATUS_LABELS);

export const INQUIRY_TYPE_LABELS = {
  property: "Property",
  standalone_plot: "Plot",
  project: "Project",
  project_unit: "Project unit",
  construction_service: "Construction",
  general_contact: "General contact",
  property_listing_request: "Listing request",
};
export const INQUIRY_TYPE_OPTIONS = toOptions(INQUIRY_TYPE_LABELS);

// Module 10: construction services (same values as CONSTRUCTION_SERVICES in the backend)
export const CONSTRUCTION_SERVICE_LABELS = {
  complete_house: "Complete house construction",
  grey_structure: "Grey structure",
  finishing: "Finishing",
  architectural_design: "Architectural design",
  interior_design: "Interior design",
  renovation: "Renovation",
  commercial_building: "Commercial building construction",
  other: "Other",
};
export const CONSTRUCTION_SERVICE_OPTIONS = toOptions(CONSTRUCTION_SERVICE_LABELS);
export const PHOTO_LABEL_OPTIONS = [
  { value: "before", label: "Before" },
  { value: "after", label: "After" },
  { value: "other", label: "Other" },
];
// "Taxila · HMC Road, Block C"
export const sitePlace = (loc) => [loc?.society, loc?.block && `Block ${loc.block}`, loc?.city].filter(Boolean).join(", ");

export const SOURCE_LABELS ={ website: "Website", whatsapp: "WhatsApp", phone: "Phone", walk_in: "Walk-in", other: "Other" };
export const SOURCE_OPTIONS = toOptions(SOURCE_LABELS);
// Staff record these by hand ("website" leads come only from the website forms)
export const MANUAL_SOURCE_OPTIONS = SOURCE_OPTIONS.filter((o) => o.value !== "website");

// What the lead is about, in a few words: "EP-1042 · Property", "Listing request · House for sale"
export const inquirySummary = (lead) => {
  if (lead.listingSnapshot?.referenceCode) return `${lead.listingSnapshot.referenceCode} · ${INQUIRY_TYPE_LABELS[lead.inquiryType]}`;
  if (lead.inquiryType === "project" && lead.listingSnapshot?.title) return `${lead.listingSnapshot.title} · Project`; // Module 9
  if (lead.inquiryType === "property_listing_request" && lead.listingRequestDetails) {
    const d = lead.listingRequestDetails;
    return [PROPERTY_TYPE_LABELS[d.propertyType], PURPOSE_LABELS[d.purpose]?.toLowerCase(), formatArea(d.size)].filter(Boolean).join(" · ");
  }
  if (lead.inquiryType === "construction_service" && lead.constructionDetails) {
    // "Construction · Grey structure · 10 Marla"
    const d = lead.constructionDetails;
    return ["Construction", CONSTRUCTION_SERVICE_LABELS[d.requestedService], formatArea(d.plotSize)].filter(Boolean).join(" · ");
  }
  return INQUIRY_TYPE_LABELS[lead.inquiryType] ?? lead.inquiryType;
};

// "10:42 am" (today) / "Yesterday" / "8 Dec 2026"
export const receivedText = (date) => {
  if (!date) return "";
  const d = new Date(date);
  const day = (x) => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(x); // 2026-12-11
  const now = new Date();
  if (day(d) === day(now)) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit", hour12: true }).format(d);
  }
  if (day(d) === day(new Date(now.getTime() - 864e5))) return "Yesterday";
  return new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, day: "numeric", month: "short", year: "numeric" }).format(d);
};

// Stored UTC date → "2026-12-20" in Pakistan time (for <input type="date">)
export const toDateInput = (date) => (date ? new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date(date)) : "");

// "Sat, 20 Dec 2026"
export const formatDay = (date) =>
  date ? new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(date)) : "";

// Today in Pakistan, "2026-12-11" (min value for visit dates)
export const todayInput = () => toDateInput(new Date());

// WhatsApp chat link to the customer (staff side): wa.me/923001234567
export const whatsappLink = (phoneNormalized) => `https://wa.me/${phoneNormalized}`;
