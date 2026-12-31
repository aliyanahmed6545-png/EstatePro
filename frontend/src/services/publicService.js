import api from "./api.js";

// Module 1 — every call the PUBLIC website makes. No login: the backend only returns published
// records and safe fields (allowlist DTOs), and works out the agency itself (AGENCY_SLUG).
//
// The journey of one request:
//   PropertiesPage (component) → listPublicProperties() (service) → Axios GET /api/public/properties?…
//   → Express route (publicRoutes.js) → validate(query) → controller → MongoDB find() → JSON → back to the page

const clean = (params) => Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v !== "" && v != null && v !== false));
const get = async (url, params, signal) => (await api.get(url, { params: clean(params), signal })).data;

export const getSettings = (signal) => get("/public/settings", null, signal).then((d) => d.settings);
export const getLocations = (signal) => get("/public/locations", null, signal).then((d) => d.locations);

export const listProperties = (params, signal) => get("/public/properties", params, signal);
export const listPlots = (params, signal) => get("/public/plots", params, signal);
export const getProperty = (slug, signal) => get(`/public/properties/${encodeURIComponent(slug)}`, null, signal).then((d) => d.property);
export const getPlot = (slug, signal) => get(`/public/plots/${encodeURIComponent(slug)}`, null, signal).then((d) => d.property);

export const listProjects = (params, signal) => get("/public/projects", params, signal);
export const getProject = (slug, signal) => get(`/public/projects/${encodeURIComponent(slug)}`, null, signal).then((d) => d.project);
export const listProjectUnits = (slug, params, signal) => get(`/public/projects/${encodeURIComponent(slug)}/units`, params, signal);
export const getUnit = (slug, signal) => get(`/public/units/${encodeURIComponent(slug)}`, null, signal).then((d) => d.unit);

export const listAgents = (params, signal) => get("/public/agents", params, signal);
export const getAgent = (slug, signal) => get(`/public/agents/${encodeURIComponent(slug)}`, null, signal);

export const listPortfolio = (params, signal) => get("/public/portfolio", params, signal);
export const getPortfolioItem = (slug, signal) => get(`/public/portfolio/${encodeURIComponent(slug)}`, null, signal).then((d) => d.item);
export const listTestimonials = (params, signal) => get("/public/testimonials", params, signal).then((d) => d.testimonials);

// ---- Forms → Leads (Module 6). The server decides inquiryType, source "website", status "new". ----
export const sendInquiry = async (body) => (await api.post("/public/inquiries", body)).data;

// Forms with photos travel as multipart: the fields as JSON text in "data", plus the files in "images"
const withPhotos = (body, files) => {
  if (!files?.length) return body;
  const form = new FormData();
  form.append("data", JSON.stringify(body));
  for (const f of files) form.append("images", f);
  return form;
};
export const sendListingRequest = async (body, files) => (await api.post("/public/listing-requests", withPhotos(body, files), { timeout: 90000 })).data;
export const sendConstructionInquiry = async (body, files) => (await api.post("/public/construction-inquiries", withPhotos(body, files), { timeout: 90000 })).data;
