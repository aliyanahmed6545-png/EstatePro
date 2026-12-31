import Agency from "../models/Agency.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCurrentAgency } from "../services/agencyService.js";
import { getSettingsDoc, toAdminSettings, toPublicSettings } from "../services/settingsService.js";
import { replaceSingleImage, clearSingleImage } from "../services/singleImageService.js";
import { brandingFolder } from "../services/imageService.js";

// GET /api/settings (Admin)
export const getSettings = asyncHandler(async (req, res) => {
  res.json({ success: true, settings: await toAdminSettings(await getSettingsDoc(req.agencyId)) });
});

// PATCH /api/settings (Admin) — send only the fields that changed. "" clears an optional field.
export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await getSettingsDoc(req.agencyId);
  const { referenceCodePrefix, socialLinks, theme, ...rest } = req.body;
  for (const [key, value] of Object.entries(rest)) settings[key] = value === "" ? undefined : value;
  for (const [key, value] of Object.entries(socialLinks ?? {})) settings.set(`socialLinks.${key}`, value === "" ? undefined : value);
  for (const [key, value] of Object.entries(theme ?? {})) settings.set(`theme.${key}`, value.toUpperCase());
  settings.updatedBy = req.user._id;
  await settings.save();

  // Agency name and reference prefix are also stored on the Agency (used by login, code generator)
  const agencyUpdate = {};
  if (rest.agencyName) agencyUpdate.name = rest.agencyName;
  if (referenceCodePrefix) agencyUpdate.referencePrefix = referenceCodePrefix; // new codes only; old codes stay
  if (Object.keys(agencyUpdate).length) {
    await Agency.updateOne({ _id: req.agencyId }, { $set: agencyUpdate }, { runValidators: true });
  }

  res.json({ success: true, settings: await toAdminSettings(settings) });
});

// POST /api/settings/logo (Admin) — multipart field "logo"
export const uploadLogo = asyncHandler(async (req, res) => {
  const settings = await getSettingsDoc(req.agencyId);
  await replaceSingleImage({ file: req.file, doc: settings, field: "logo", folder: brandingFolder(req.agencyId) });
  res.status(201).json({ success: true, settings: await toAdminSettings(settings) });
});

// DELETE /api/settings/logo (Admin)
export const removeLogo = asyncHandler(async (req, res) => {
  const settings = await getSettingsDoc(req.agencyId);
  if (!settings.logo) throw new AppError("There is no logo to remove", 404);
  await clearSingleImage({ doc: settings, field: "logo" });
  res.json({ success: true, settings: await toAdminSettings(settings) });
});

// GET /api/settings/brand (any staff) — name + logo for the dashboard header (no secrets anyway)
export const getBrand = asyncHandler(async (req, res) => {
  const s = toPublicSettings(await getSettingsDoc(req.agencyId));
  res.json({ success: true, brand: { agencyName: s.agencyName, logoUrl: s.logoUrl, whatsappNumber: s.whatsappNumber, phone: s.phone } });
});

// GET /api/public/settings — the SAFE allowlisted copy for the website
export const getPublicSettings = asyncHandler(async (req, res) => {
  const agency = await getCurrentAgency();
  res.json({ success: true, settings: toPublicSettings(await getSettingsDoc(agency._id)) });
});
