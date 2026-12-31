import api from "./api.js";

// Module 5 — agent endpoints. The backend decides who may do what (Admin vs the agent).

const withoutEmpty = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));

// ---------- Admin ----------
export const listAgents = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/agents", { params: withoutEmpty(params), signal });
  return { agents: data.agents, pagination: data.pagination };
};

export const getAgent = async (id, { signal } = {}) => {
  const { data } = await api.get(`/agents/${id}`, { signal });
  return data.agent;
};

export const createAgent = async (agent) => {
  const { data } = await api.post("/agents", agent);
  return data.agent;
};

export const updateAgent = async (id, changes) => {
  const { data } = await api.patch(`/agents/${id}`, changes);
  return data.agent;
};

// reassignTo: undefined = just try (409 if they have listings), "<agentId>" = move them, null = unassign
export const setAgentStatus = async (id, isActive, reassignTo) => {
  const body = { isActive };
  if (reassignTo !== undefined) body.reassignTo = reassignTo;
  const { data } = await api.patch(`/agents/${id}/status`, body);
  return { agent: data.agent, moved: data.moved, movedLeads: data.movedLeads, movedVisits: data.movedVisits };
};

// Delete for good. reassignTo like setAgentStatus ("<agentId>", null = unassigned, undefined = just try)
export const deleteAgent = async (id, reassignTo) => {
  const params = reassignTo === undefined ? {} : { reassignTo: reassignTo ?? "unassigned" };
  const { data } = await api.delete(`/agents/${id}`, { params });
  return { moved: data.moved, movedLeads: data.movedLeads, movedVisits: data.movedVisits };
};

const photoForm = (file) => {
  const form = new FormData();
  form.append("avatar", file);
  return form;
};

export const uploadAgentAvatar = async (id, file) => {
  const { data } = await api.post(`/agents/${id}/avatar`, photoForm(file), { timeout: 120000 });
  return data.agent;
};

export const removeAgentAvatar = async (id) => {
  const { data } = await api.delete(`/agents/${id}/avatar`);
  return data.agent;
};

// propertyIds: [...], agentId: a user id or null (= unassign)
export const bulkAssign = async (propertyIds, agentId) => {
  const { data } = await api.patch("/properties/bulk-assign", { propertyIds, assignedAgent: agentId });
  return data;
};

// ---------- The logged-in agent ----------
export const getMyAgentProfile = async () => {
  const { data } = await api.get("/agents/me");
  return data.agent;
};

export const updateMyAgentProfile = async (changes) => {
  const { data } = await api.patch("/agents/me", changes);
  return data.agent;
};

export const uploadMyAvatar = async (file) => {
  const { data } = await api.post("/agents/me/avatar", photoForm(file), { timeout: 120000 });
  return data.agent;
};

export const removeMyAvatar = async () => {
  const { data } = await api.delete("/agents/me/avatar");
  return data.agent;
};
