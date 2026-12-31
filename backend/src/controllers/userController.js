import User from "../models/User.js";
import Property from "../models/Property.js";
import ProjectUnit from "../models/ProjectUnit.js";
import Lead from "../models/Lead.js";
import Appointment, { OPEN_APPOINTMENT_STATUSES } from "../models/Appointment.js";
import { changeUserStatus, deleteUserAccount } from "../services/agentService.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { isValidId } from "../validators/userValidators.js";
import { containsRegex } from "../utils/regex.js";

// Every query includes { agencyId: req.agencyId }, so an Admin can only ever
// see or change users of their OWN agency, even if they guess another user's id.

// Find one user of the caller's agency, or answer 404
const findAgencyUser = async (req) => {
  if (!isValidId(req.params.id)) throw new AppError("User not found", 404);

  const user = await User.findOne({ _id: req.params.id, agencyId: req.agencyId });
  if (!user) throw new AppError("User not found", 404);

  return user;
};

// GET /api/users?search=&role=&status=&page=&limit=
export const listUsers = asyncHandler(async (req, res) => {
  const { search, role, status, page, limit } = req.validatedQuery;

  const filter = { agencyId: req.agencyId };
  if (role) filter.role = role;
  if (status) filter.isActive = status === "active";
  if (search) {
    const pattern = containsRegex(search); // safe, case-insensitive "contains"
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }

  // Run the page query and the count at the same time
  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    users,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

// GET /api/users/:id
export const getUser = asyncHandler(async (req, res) => {
  const user = await findAgencyUser(req);
  res.json({ success: true, user });
});

// POST /api/users   body: { name, email, phone?, role, password }
export const createUser = asyncHandler(async (req, res) => {
  const { name, email, phone, role, password } = req.body;

  const user = new User({
    agencyId: req.agencyId, // from the logged-in Admin, never from the body
    name,
    email,
    phone: phone ?? undefined,
    role,
  });
  await user.setPassword(password);
  await user.save(); // a duplicate email in this agency → 409 from the error handler

  res.status(201).json({ success: true, user });
});

// PATCH /api/users/:id   body: { name?, email?, phone?, role? }
export const updateUser = asyncHandler(async (req, res) => {
  const user = await findAgencyUser(req);
  const { name, email, phone, role } = req.body;

  // An Admin can't change their own role: it prevents an agency from accidentally
  // being left without any Admin. Another Admin must do it.
  if (role !== undefined && role !== user.role && user._id.equals(req.user._id)) {
    throw new AppError("You cannot change your own role", 400);
  }

  // Modules 5–6: only agents hold listings and leads, so an agent who has any can't become an admin
  if (role === "admin" && user.role === "agent") {
    const [properties, units, leads] = await Promise.all([
      Property.countDocuments({ agencyId: req.agencyId, assignedAgent: user._id }),
      ProjectUnit.countDocuments({ agencyId: req.agencyId, assignedAgent: user._id }), // Module 9
      Lead.countDocuments({ agencyId: req.agencyId, assignedAgent: user._id }),
    ]);
    const count = properties + units;
    if (count > 0) {
      throw new AppError(`Reassign this agent's ${count} listing${count === 1 ? "" : "s"} before making them an admin`, 409);
    }
    if (leads > 0) {
      throw new AppError(`Reassign this agent's ${leads} lead${leads === 1 ? "" : "s"} before making them an admin`, 409);
    }
    const visits = await Appointment.countDocuments({ agencyId: req.agencyId, assignedAgent: user._id, status: { $in: OPEN_APPOINTMENT_STATUSES } });
    if (visits > 0) {
      throw new AppError(`Move this agent's ${visits} upcoming visit${visits === 1 ? "" : "s"} to another agent before making them an admin`, 409);
    }
  }

  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email;
  if (phone !== undefined) user.phone = phone ?? undefined;
  if (role !== undefined) user.role = role;

  await user.save();
  res.json({ success: true, user });
});

// DELETE /api/users/:id?reassignTo=<agentId>|unassigned — not yourself; agents with listings need a choice
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await findAgencyUser(req);
  const { moved, movedLeads, movedVisits } = await deleteUserAccount({ user, reassignTo: req.validatedQuery.reassignTo, agencyId: req.agencyId, actor: req.user });
  res.json({ success: true, message: `${user.name} was deleted`, moved, movedLeads, movedVisits });
});

// PATCH /api/users/:id/status   body: { isActive, reassignTo? }
// Same rule as /api/agents/:id/status (Module 5): an agent with listings needs a reassign decision.
export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await findAgencyUser(req);
  const { isActive, reassignTo } = req.body;
  const result = await changeUserStatus({ user, isActive, reassignTo, agencyId: req.agencyId, actor: req.user });
  res.json({ success: true, user: result.user, moved: result.moved, movedLeads: result.movedLeads, movedVisits: result.movedVisits });
});
