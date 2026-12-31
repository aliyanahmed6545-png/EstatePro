import api from "./api.js";

// GET /api/health → { status: "ok", db: "connected" }
export const getHealth = async () => {
  const { data } = await api.get("/health");
  return data;
};
