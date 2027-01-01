import bcrypt from "bcryptjs";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { signToken, setAuthCookie, clearAuthCookie } from "../utils/token.js";
import { saveAvatar, clearAvatar } from "../services/avatarService.js";
import { logActivity } from "../services/activityService.js";

// When the email doesn't exist we still run one bcrypt comparison against this dummy hash.
// Otherwise "unknown email" would answer faster than "wrong password", and an attacker
// could measure the time to find out which emails have accounts.
const dummyHashPromise = User.hashPassword("estatepro-dummy-password");

// POST /api/auth/login   body: { email, password } (already checked by validate(loginSchema))
export const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe } = req.body;

  // 1. The agency comes from server settings, never from the request
  const agency = await getCurrentAgency();

  // 2. Find the user inside that agency, including the normally hidden hash
  const user = await User.findOne({ agencyId: agency._id, email }).select("+passwordHash");

  // 3. Compare passwords (same message for unknown email and wrong password)
  const passwordOk = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, await dummyHashPromise);

  if (!user || !passwordOk) {
    throw new AppError("Invalid email or password", 401);
  }

  // 4. Deactivated accounts can't log in
  if (!user.isActive) {
    throw new AppError("Your account is deactivated. Please contact your agency admin.", 403);
  }

  // 5. Record the login time
  user.lastLoginAt = new Date();
  await user.save();

  // 6. Issue the token in an HTTP-only cookie. The token is never put in the JSON body.
  setAuthCookie(res, signToken(user._id), { persistent: rememberMe });

  logActivity({ agencyId: user.agencyId, actor: user, action: "login", entityType: "auth", entityId: user._id, summary: ` logged in` }); // Module 8 (not awaited)
  res.json({ success: true, user }); // toJSON removes passwordHash
});

// POST /api/auth/logout — public on purpose: it must work even if the cookie already expired
export const logout = (req, res) => {
  clearAuthCookie(res);
  res.json({ success: true, message: "Logged out" });
};

// GET /api/auth/me — who is logged in? The frontend calls this on every page load.
export const getMe = (req, res) => {
  res.json({ success: true, user: req.user }); // req.user was set by requireAuth
};

// PATCH /api/auth/me   body: { name?, phone? }
export const updateMe = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  const user = req.user;

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone ?? undefined; // null clears the phone

  await user.save();
  res.json({ success: true, user });
});

// POST /api/auth/me/avatar (multipart, field "avatar") · DELETE /api/auth/me/avatar
// Every logged-in user (admin or agent) can set their own profile photo.
export const uploadMyPhoto = asyncHandler(async (req, res) => {
  res.json({ success: true, user: await saveAvatar(req, req.user) });
});
export const removeMyPhoto = asyncHandler(async (req, res) => {
  res.json({ success: true, user: await clearAvatar(req.user) });
});

// PATCH /api/auth/me/email   body: { newEmail, currentPassword }   (Admin only, see authRoutes.js)
// The email is the login username, so we ask for the password again: someone who finds the
// Admin's computer still logged in can't take over the account by changing its email.
export const changeEmail = asyncHandler(async (req, res) => {
  const { newEmail, currentPassword } = req.body;

  const user = await User.findById(req.user._id).select("+passwordHash");

  // 400, not 401, for the same reason as in changePassword below
  if (!(await user.comparePassword(currentPassword))) {
    throw new AppError("Current password is incorrect", 400, [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }

  if (newEmail === user.email) {
    throw new AppError("This is already your email", 400, [{ field: "newEmail", message: "This is already your email" }]);
  }

  // Email must be unique inside the agency (the unique index would also refuse it, with a less clear message)
  const taken = await User.exists({ agencyId: user.agencyId, email: newEmail, _id: { $ne: user._id } });
  if (taken) {
    throw new AppError("Another user in your agency already uses this email", 409, [
      { field: "newEmail", message: "Another user in your agency already uses this email" },
    ]);
  }

  user.email = newEmail;
  await user.save();

  logActivity({ agencyId: user.agencyId, actor: user, action: "update", entityType: "user", entityId: user._id, summary: " changed their login email" }); // not awaited
  res.json({ success: true, user }); // toJSON removes passwordHash
});

// PATCH /api/auth/me/password   body: { currentPassword, newPassword }
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select("+passwordHash");

  // 400, not 401: the user IS logged in, they just typed the wrong current password.
  // (A 401 would make the frontend think the session ended and log them out.)
  if (!(await user.comparePassword(currentPassword))) {
    throw new AppError("Current password is incorrect", 400, [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }

  await user.setPassword(newPassword); // also logs out other devices (passwordChangedAt)
  await user.save();

  // Give THIS device a fresh token so it stays logged in
  setAuthCookie(res, signToken(user._id));
  res.json({ success: true, message: "Password changed" });
});
