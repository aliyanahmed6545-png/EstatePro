import { getDbStatus } from "../config/db.js";

// GET /api/health
// 200 { status: "ok", db: "connected" } when everything works,
// 503 { status: "error", db: "<state>" } when the database is not connected.
export const getHealth = (req, res) => {
  const db = getDbStatus();
  const healthy = db === "connected";

  res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "error",
    db,
  });
};
