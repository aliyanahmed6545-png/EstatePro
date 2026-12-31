import mongoose from "mongoose";
import User from "../models/User.js";
import Agency from "../models/Agency.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { AUTH_COOKIE, verifyToken, clearAuthCookie } from "../utils/token.js";

// Who is calling? Runs before every protected route.
// On success it sets:
//   req.user     — the logged-in user, loaded fresh from the database
//   req.agencyId — taken ONLY from that user, never from the request body or query
export const requireAuth = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) {
    throw new AppError("Please log in to continue", 401);
  }

  // 1. Is the token genuine and not expired?
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    clearAuthCookie(res);
    throw new AppError("Your session has expired. Please log in again.", 401);
  }

  // 2. Does the user still exist? (loaded on every request, so changes apply at once)
  const user = mongoose.isValidObjectId(payload.sub) ? await User.findById(payload.sub) : null;
  if (!user || user.changedPasswordAfter(payload.iat)) {
    clearAuthCookie(res);
    throw new AppError("Your session has expired. Please log in again.", 401);
  }

  // 3. Is the user (and their agency) still active?
  const agencyActive = await Agency.exists({ _id: user.agencyId, isActive: true });
  if (!user.isActive || !agencyActive) {
    clearAuthCookie(res);
    throw new AppError("Your account is deactivated. Please contact your agency admin.", 403);
  }

  req.user = user;
  req.agencyId = user.agencyId;
  next();
});

// Is the caller allowed? Use after requireAuth, e.g. requireRole("admin").
export const requireRole =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!allowedRoles.includes(req.user?.role)) {
      return next(new AppError("You do not have permission to do this", 403));
    }
    next();
  };
