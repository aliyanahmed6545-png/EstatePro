import api from "./api.js";

// Admin-only endpoints. The backend checks the role; hiding buttons in the UI is not security.

// params: { search, role, status, page, limit } — empty values are left out
export const listUsers = async (params, { signal } = {}) => {
  const query = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));
  const { data } = await api.get("/users", { params: query, signal });
  return { users: data.users, pagination: data.pagination };
};

export const createUser = async (user) => {
  const { data } = await api.post("/users", user);
  return data.user;
};

export const updateUser = async (id, changes) => {
  const { data } = await api.patch(`/users/${id}`, changes);
  return data.user;
};

// reassignTo (agents with listings): "<agentId>" or null (= unassigned); undefined = just try
export const deleteUser = async (id, reassignTo) => {
  const params = reassignTo === undefined ? {} : { reassignTo: reassignTo ?? "unassigned" };
  const { data } = await api.delete(`/users/${id}`, { params });
  return data;
};

export const setUserStatus = async (id, isActive) => {
  const { data } = await api.patch(`/users/${id}/status`, { isActive });
  return data.user;
};
