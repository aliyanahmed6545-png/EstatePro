import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import propertyRoutes from "./routes/propertyRoutes.js";
import publicRoutes from "./routes/publicRoutes.js";
import agentRoutes from "./routes/agentRoutes.js";
import leadRoutes from "./routes/leadRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import unitRoutes from "./routes/unitRoutes.js";
import portfolioRoutes from "./routes/portfolioRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import testimonialRoutes from "./routes/testimonialRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();

// In production (Vercel) the app sits behind Vercel's proxy, which puts the visitor's IP in
// the X-Forwarded-For header. Trusting that one hop makes req.ip the visitor's real IP, so
// rate limits count each visitor separately instead of treating everyone as one proxy IP.
if (env.isProduction) {
  app.set("trust proxy", 1);
}

// 1. Security headers (also removes the "X-Powered-By: Express" header)
app.use(helmet());

// 2. CORS: only the addresses in CLIENT_URL may call this API from a browser.
//    credentials: true lets the browser send and receive the login cookie.
app.use(cors({ origin: env.clientUrls, credentials: true }));

// 3. Read JSON request bodies (max 1 MB) and cookies
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// 4. Routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/properties", propertyRoutes); // dashboard (Admin / Agent)
app.use("/api/agents", agentRoutes); // Module 5 (Admin; agents for /me)
app.use("/api/leads", leadRoutes); // Module 6 (Admin; Agents see assigned leads)
app.use("/api/appointments", appointmentRoutes); // Module 7
app.use("/api/projects", projectRoutes); // Module 9 (Admin)
app.use("/api/units", unitRoutes); // Module 9 (Admin; Agents see assigned units)
app.use("/api/portfolio", portfolioRoutes); // Module 10 (Admin)
app.use("/api/settings", settingsRoutes); // Module 8 (Admin; brand: all staff)
app.use("/api/testimonials", testimonialRoutes); // Module 8 (Admin)
app.use("/api/public", publicRoutes); // public website (no login, published only)

app.use("/api", dashboardRoutes); // Module 8: /api/dashboard/*, /api/reports, /api/activity

// 5. Nothing matched: 404, then every error goes to one handler (these must stay last)
app.use(notFound);
app.use(errorHandler);

export default app;
