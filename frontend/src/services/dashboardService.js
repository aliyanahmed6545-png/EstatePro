import api from "./api.js";

// Module 8 — dashboards, reports, settings, testimonials, activity log.
// Every number comes from the backend (MongoDB aggregations); nothing is calculated or hardcoded here.

const withoutEmpty = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

export const getAdminDashboard = async ({ signal } = {}) => (await api.get("/dashboard/admin", { signal })).data.dashboard;
export const getAgentDashboard = async ({ signal } = {}) => (await api.get("/dashboard/agent", { signal })).data.dashboard;
export const getReports = async (params = {}, { signal } = {}) => (await api.get("/reports", { params: withoutEmpty(params), signal })).data.reports;

export const listActivity = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/activity", { params: withoutEmpty(params), signal });
  return { activities: data.activities, pagination: data.pagination };
};

// ---- Settings ----
export const getSettings = async ({ signal } = {}) => (await api.get("/settings", { signal })).data.settings;
export const updateSettings = async (changes) => (await api.patch("/settings", changes)).data.settings;
export const uploadLogo = async (file) => {
  const form = new FormData();
  form.append("logo", file);
  return (await api.post("/settings/logo", form, { timeout: 60000 })).data.settings;
};
export const removeLogo = async () => (await api.delete("/settings/logo")).data.settings;

// ---- Testimonials ----
export const listTestimonials = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/testimonials", { params: withoutEmpty(params), signal });
  return { testimonials: data.testimonials, pagination: data.pagination };
};
export const createTestimonial = async (body) => (await api.post("/testimonials", body)).data.testimonial;
export const updateTestimonial = async (id, changes) => (await api.patch(`/testimonials/${id}`, changes)).data.testimonial;
export const deleteTestimonial = async (id) => (await api.delete(`/testimonials/${id}`)).data;
export const uploadTestimonialPhoto = async (id, file) => {
  const form = new FormData();
  form.append("photo", file);
  return (await api.post(`/testimonials/${id}/photo`, form, { timeout: 60000 })).data.testimonial;
};
export const removeTestimonialPhoto = async (id) => (await api.delete(`/testimonials/${id}/photo`)).data.testimonial;
