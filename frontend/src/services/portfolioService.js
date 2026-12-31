import api from "./api.js";

// Module 10 — construction portfolio (Admin only)

const withoutEmpty = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

export const listPortfolio = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/portfolio", { params: withoutEmpty(params), signal });
  return { items: data.items, pagination: data.pagination };
};
export const getPortfolioItem = async (id, { signal } = {}) => (await api.get(`/portfolio/${id}`, { signal })).data.item;
export const createPortfolioItem = async (body) => (await api.post("/portfolio", body)).data.item;
export const updatePortfolioItem = async (id, changes) => (await api.patch(`/portfolio/${id}`, changes)).data.item;
export const updatePortfolioPublication = async (id, changes) => (await api.patch(`/portfolio/${id}/publication`, changes)).data.item;
export const deletePortfolioItem = async (id) => (await api.delete(`/portfolio/${id}`)).data;

// Same shape as the other photo APIs, plus setLabel (before / after) — PhotoManager shows the label picker
export const PORTFOLIO_PHOTO_API = {
  upload: async (id, files, { onProgress } = {}) => {
    const form = new FormData();
    for (const file of files) form.append("images", file);
    const { data } = await api.post(`/portfolio/${id}/images`, form, {
      timeout: 120000,
      onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
    });
    return data.images;
  },
  setCover: async (id, imageId) => (await api.patch(`/portfolio/${id}/images/${imageId}/cover`)).data.images,
  setLabel: async (id, imageId, label) => (await api.patch(`/portfolio/${id}/images/${imageId}`, { label })).data.images,
  remove: async (id, imageId) => (await api.delete(`/portfolio/${id}/images/${imageId}`)).data.images,
};
