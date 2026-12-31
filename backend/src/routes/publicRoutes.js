import { Router } from "express";
import validate from "../middleware/validate.js";
import { publicReadLimiter, inquiryLimiter } from "../middleware/rateLimiter.js";
import { uploadListingRequestImages, uploadConstructionImages, parseMultipartData } from "../middleware/upload.js";
import { listPublicPortfolio, getPublicPortfolioItem } from "../controllers/publicPortfolioController.js";
import { publicPortfolioQuerySchema } from "../validators/portfolioValidators.js";
import { publicListQuerySchema } from "../validators/propertyValidators.js";
import {
  listPublicProperties,
  getPublicProperty,
  getPublicLocations,
  listPublicPlots,
  getPublicPlot,
} from "../controllers/publicPropertyController.js";
import { listPublicAgents, getPublicAgent } from "../controllers/publicAgentController.js";
import { publicAgentsQuerySchema } from "../validators/agentValidators.js";
import { submitInquiry, submitListingRequest, submitConstructionInquiry } from "../controllers/publicLeadController.js";
import { publicInquirySchema, publicListingRequestSchema, publicConstructionInquirySchema } from "../validators/leadValidators.js";
import { listPublicProjects, getPublicProject, listPublicProjectUnits, getPublicUnit } from "../controllers/publicProjectController.js";
import { publicProjectsQuerySchema, publicUnitsQuerySchema } from "../validators/projectValidators.js";
import { getPublicSettings } from "../controllers/settingsController.js";
import { listPublicTestimonials } from "../controllers/testimonialController.js";
import { publicTestimonialsQuerySchema } from "../validators/settingsValidators.js";

// Routes for the public website: no login, published data only, rate-limited.
const router = Router();

router.use(publicReadLimiter);

router.get("/properties", validate(publicListQuerySchema, "query"), listPublicProperties);
router.get("/properties/:slug", getPublicProperty);
router.get("/plots", validate(publicListQuerySchema, "query"), listPublicPlots); // Module 4
router.get("/plots/:slug", getPublicPlot);
router.get("/locations", getPublicLocations);

// Module 5: published profiles of active agents
router.get("/agents", validate(publicAgentsQuerySchema, "query"), listPublicAgents);
router.get("/agents/:slug", getPublicAgent);

// Module 9: published projects and their published units
router.get("/projects", validate(publicProjectsQuerySchema, "query"), listPublicProjects);
router.get("/projects/:slug", getPublicProject);
router.get("/projects/:slug/units", validate(publicUnitsQuerySchema, "query"), listPublicProjectUnits);
router.get("/units/:slug", getPublicUnit);

// Module 10: published construction portfolio
router.get("/portfolio", validate(publicPortfolioQuerySchema, "query"), listPublicPortfolio);
router.get("/portfolio/:slug", getPublicPortfolioItem);

// Module 8: agency contact/brand details (safe allowlist) and published testimonials
router.get("/settings", getPublicSettings);
router.get("/testimonials", validate(publicTestimonialsQuerySchema, "query"), listPublicTestimonials);

// Module 6: website forms → Leads. The strict inquiry limiter runs FIRST (before any work).
router.post("/inquiries", inquiryLimiter, validate(publicInquirySchema), submitInquiry);
router.post(
  "/listing-requests",
  inquiryLimiter,
  uploadListingRequestImages,
  parseMultipartData,
  validate(publicListingRequestSchema),
  submitListingRequest
);
// Module 10: "Build my house" — JSON, or multipart "data" + up to 5 "images"
router.post(
  "/construction-inquiries",
  inquiryLimiter,
  uploadConstructionImages,
  parseMultipartData,
  validate(publicConstructionInquirySchema),
  submitConstructionInquiry
);

export default router;
