import api from "./api.js";

// Dashboard property endpoints (Admin and Agent). The backend decides what each role may see and change.

const withoutEmpty = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));

export const listProperties = async (params, { signal } = {}) => {
  const { data } = await api.get("/properties", { params: withoutEmpty(params), signal });
  return { properties: data.properties, pagination: data.pagination };
};

export const getProperty = async (id, { signal } = {}) => {
  const { data } = await api.get(`/properties/${id}`, { signal });
  return data.property;
};

export const createProperty = async (property) => {
  const { data } = await api.post("/properties", property);
  return data.property;
};

export const updateProperty = async (id, changes) => {
  const { data } = await api.patch(`/properties/${id}`, changes);
  return data.property;
};

// { publicationStatus?: "draft" | "published" | "archived", isFeatured?: boolean }
export const updatePublication = async (id, changes) => {
  const { data } = await api.patch(`/properties/${id}/publication`, changes);
  return data.property;
};

// agentId = a user id, or null to unassign
export const assignAgent = async (id, agentId) => {
  const { data } = await api.patch(`/properties/${id}/assign`, { assignedAgent: agentId });
  return data.property;
};

export const deleteProperty = async (id) => {
  await api.delete(`/properties/${id}`);
};

// Photos: sent as multipart/form-data (files can't travel inside JSON)
export const uploadImages = async (id, files, { onProgress } = {}) => {
  const form = new FormData();
  for (const file of files) form.append("images", file);
  const { data } = await api.post(`/properties/${id}/images`, form, {
    timeout: 120000, // photos can take a while on slow connections
    onUploadProgress: (event) => onProgress?.(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
  });
  return data.images;
};

export const setCoverImage = async (id, imageId) => {
  const { data } = await api.patch(`/properties/${id}/images/${imageId}/cover`);
  return data.images;
};

export const removeImage = async (id, imageId) => {
  const { data } = await api.delete(`/properties/${id}/images/${imageId}`);
  return data.images;
};
