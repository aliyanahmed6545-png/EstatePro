import api from "./api.js";

// Module 6 — lead endpoints. The backend decides what each role may see and do:
// an Agent only ever receives their own assigned leads.

const withoutEmpty = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));

export const listLeads = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/leads", { params: withoutEmpty(params), signal });
  return { leads: data.leads, statusCounts: data.statusCounts, pagination: data.pagination };
};

export const getLead = async (id, { signal } = {}) => {
  const { data } = await api.get(`/leads/${id}`, { signal });
  return data.lead;
};

// The same customer's other inquiries (matched by phone)
export const getLeadHistory = async (id, { signal } = {}) => {
  const { data } = await api.get(`/leads/${id}/history`, { signal });
  return data.leads;
};

export const createLead = async (lead) => {
  const { data } = await api.post("/leads", lead);
  return data.lead;
};

export const updateLead = async (id, changes) => {
  const { data } = await api.patch(`/leads/${id}`, changes);
  return data.lead;
};

export const assignLead = async (id, agentId) => {
  const { data } = await api.patch(`/leads/${id}/assign`, { assignedAgent: agentId });
  return data.lead;
};

export const setLeadStatus = async (id, status, note) => {
  const { data } = await api.patch(`/leads/${id}/status`, note ? { status, note } : { status });
  return data.lead;
};

export const addLeadNote = async (id, text) => {
  const { data } = await api.post(`/leads/${id}/notes`, { text });
  return data.lead;
};

export const deleteLead = async (id) => {
  const { data } = await api.delete(`/leads/${id}`);
  return data;
};
