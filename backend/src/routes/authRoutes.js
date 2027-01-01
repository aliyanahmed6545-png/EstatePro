import { Router } from "express";
import { login, logout, getMe, updateMe, changeEmail, changePassword, uploadMyPhoto, removeMyPhoto } from "../controllers/authController.js";
import { uploadAvatarImage } from "../middleware/upload.js";
import validate from "../middleware/validate.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { loginLimiter } from "../middleware/rateLimiter.js";
import { loginSchema, updateMeSchema, changeEmailSchema, changePasswordSchema } from "../validators/authValidators.js";

const router = Router();

// Middleware runs left to right, e.g. rate limit → validate body → controller

// Public
router.post("/login", loginLimiter, validate(loginSchema), login);
router.post("/logout", logout);

// Logged in (Admin or Agent)
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, validate(updateMeSchema), updateMe);
router.patch("/me/password", requireAuth, validate(changePasswordSchema), changePassword);
// Admin only: Agents' login emails stay controlled by the Admin (Users page).
// loginLimiter: 5 wrong passwords per 15 minutes, so the password can't be guessed here either.
router.patch("/me/email", requireAuth, requireRole("admin"), loginLimiter, validate(changeEmailSchema), changeEmail);
router.post("/me/avatar", requireAuth, uploadAvatarImage, uploadMyPhoto);
router.delete("/me/avatar", requireAuth, removeMyPhoto);

export default router;
