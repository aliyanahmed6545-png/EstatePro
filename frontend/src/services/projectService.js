import api from "./api.js";

// Module 9 — projects (Admin) and project units (Admin; Agents: their assigned units)

const withoutEmpty = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

// ---------- Projects ----------
export const listProjects = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/projects", { params: withoutEmpty(params), signal });
  return { projects: data.projects, pagination: data.pagination };
};
export const getProject = async (id, { signal } = {}) => (await api.get(`/projects/${id}`, { signal })).data.project;
export const createProject = async (body) => (await api.post("/projects", body)).data.project;
export const updateProject = async (id, changes) => (await api.patch(`/projects/${id}`, changes)).data.project;
export const updateProjectPublication = async (id, changes) => (await api.patch(`/projects/${id}/publication`, changes)).data;
export const deleteProject = async (id) => (await api.delete(`/projects/${id}`)).data;

const uploader = (path) => async (id, files, { onProgress } = {}) => {
  const form = new FormData();
  for (const file of files) form.append("images", file);
  const { data } = await api.post(`/${path}/${id}/images`, form, {
    timeout: 120000,
    onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
  });
  return data.images;
};
// Same shape as the property photo functions, so PhotoManager can use either
export const PROJECT_PHOTO_API = {
  upload: uploader("projects"),
  setCover: async (id, imageId) => (await api.patch(`/projects/${id}/images/${imageId}/cover`)).data.images,
  remove: async (id, imageId) => (await api.delete(`/projects/${id}/images/${imageId}`)).data.images,
};
export const UNIT_PHOTO_API = {
  upload: uploader("units"),
  setCover: async (id, imageId) => (await api.patch(`/units/${id}/images/${imageId}/cover`)).data.images,
  remove: async (id, imageId) => (await api.delete(`/units/${id}/images/${imageId}`)).data.images,
};

// ---------- Units ----------
export const listProjectUnits = async (projectId, params = {}, { signal } = {}) => {
  const { data } = await api.get(`/projects/${projectId}/units`, { params: withoutEmpty(params), signal });
  return { units: data.units, availabilityCounts: data.availabilityCounts, pagination: data.pagination };
};
export const listUnits = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/units", { params: withoutEmpty(params), signal });
  return { units: data.units, availabilityCounts: data.availabilityCounts, pagination: data.pagination };
};
export const getUnit = async (id, { signal } = {}) => (await api.get(`/units/${id}`, { signal })).data.unit;
export const createUnit = async (projectId, body) => (await api.post(`/projects/${projectId}/units`, body)).data.unit;
export const bulkCreateUnits = async (projectId, body) => (await api.post(`/projects/${projectId}/units/bulk`, body)).data;
export const updateUnit = async (id, changes) => (await api.patch(`/units/${id}`, changes)).data.unit;
export const updateUnitPublication = async (id, publicationStatus) => (await api.patch(`/units/${id}/publication`, { publicationStatus })).data.unit;
export const assignUnit = async (id, assignedAgent) => (await api.patch(`/units/${id}/assign`, { assignedAgent })).data.unit;
export const deleteUnit = async (id) => (await api.delete(`/units/${id}`)).data;
