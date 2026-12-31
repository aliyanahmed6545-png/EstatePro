import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import { uploadPropertyImages } from "../middleware/upload.js";
import {
  listPortfolio,
  getPortfolioItem,
  createPortfolioItem,
  updatePortfolioItem,
  updatePortfolioPublication,
  deletePortfolioItem,
  addPortfolioImages,
  setPortfolioCover,
  setPortfolioImageLabel,
  removePortfolioImage,
} from "../controllers/portfolioController.js";
import {
  listPortfolioQuerySchema,
  createPortfolioSchema,
  updatePortfolioSchema,
  portfolioPublicationSchema,
  imageLabelSchema,
} from "../validators/portfolioValidators.js";

import { track, tails } from "../services/activityService.js";

// Module 10 — construction portfolio (showcase). Admin only.
const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/", validate(listPortfolioQuerySchema, "query"), listPortfolio);
router.post("/", track("create", "portfolio", "item"), validate(createPortfolioSchema), createPortfolioItem);
router.get("/:id", getPortfolioItem);
router.patch("/:id", track("update", "portfolio", "item"), validate(updatePortfolioSchema), updatePortfolioItem);
router.delete("/:id", track("delete", "portfolio", "item"), deletePortfolioItem);
router.patch("/:id/publication", track("publish", "portfolio", "item", tails.publication), validate(portfolioPublicationSchema), updatePortfolioPublication);

router.post("/:id/images", uploadPropertyImages, addPortfolioImages);
router.patch("/:id/images/:imageId/cover", setPortfolioCover);
router.patch("/:id/images/:imageId", validate(imageLabelSchema), setPortfolioImageLabel);
router.delete("/:id/images/:imageId", removePortfolioImage);

export default router;
