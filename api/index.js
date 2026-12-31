// Vercel entry point for the EstatePro API.
// Vercel turns every file in /api into a serverless function. vercel.json sends every
// /api/... request here, and the same Express app as in development handles it.
// (Locally we still use backend/src/server.js, which calls app.listen().)
import app from "../backend/src/app.js";
import connectDB from "../backend/src/config/db.js";

export default async function handler(req, res) {
  try {
    await connectDB(); // reuses the open connection after the first request
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    return res.status(503).json({ success: false, message: "Service temporarily unavailable. Please try again." });
  }
  return app(req, res);
}
