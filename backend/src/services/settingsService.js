import AgencySettings from "../models/AgencySettings.js";
import Agency from "../models/Agency.js";
import { DEFAULT_LOCATIONS } from "../config/locations.js";

// Module 8 — the one settings document of an agency.
// The first call creates it (upsert) with the starting location list and the agency's name,
// so every agency always has settings to read and edit.
export const getSettingsDoc = async (agencyId) => {
  let settings = await AgencySettings.findOne({ agencyId });
  if (!settings) {
    const agency = await Agency.findById(agencyId).select("name").lean();
    settings = await AgencySettings.findOneAndUpdate(
      { agencyId },
      { $setOnInsert: { agencyId, locations: DEFAULT_LOCATIONS, agencyName: agency?.name } },
      { upsert: true, returnDocument: "after" }
    );
  }
  if (!settings.agencyName) {
    // older settings documents (made in Module 3 for locations only)
    const agency = await Agency.findById(agencyId).select("name").lean();
    settings.agencyName = agency?.name;
  }
  return settings;
};

// Everything the Admin settings page needs (+ the reference prefix, which lives on Agency)
export const toAdminSettings = async (settings) => {
  const agency = await Agency.findById(settings.agencyId).select("name referencePrefix").lean();
  const s = settings.toJSON();
  delete s.locations; // has its own tab/API (/api/locations)
  return { ...s, agencyName: s.agencyName ?? agency?.name, referenceCodePrefix: agency?.referencePrefix ?? "EP" };
};

// The SAFE public copy (allowlist). No ids, no Cloudinary publicId, no updatedBy, no internal fields.
export const toPublicSettings = (settings) => {
  const s = settings.toObject ? settings.toObject() : settings;
  const social = Object.fromEntries(Object.entries(s.socialLinks ?? {}).filter(([, v]) => v));
  return {
    agencyName: s.agencyName ?? "",
    constructionBrandName: s.constructionBrandName || s.agencyName || "",
    description: s.description ?? "",
    logoUrl: s.logo?.url ?? null,
    email: s.email ?? null,
    phone: s.phone ?? null, // normalized 923001234567 → tel:+923001234567
    whatsappNumber: s.whatsappNumber ?? null, // normalized → https://wa.me/923001234567
    address: s.address ?? null,
    city: s.city ?? null,
    socialLinks: social,
    theme: { primaryColor: s.theme?.primaryColor ?? "#0E3B2E", accentColor: s.theme?.accentColor ?? "#C9A45C" },
    seoTitle: s.seoTitle || s.agencyName || "",
    seoDescription: s.seoDescription ?? "",
  };
};

// "Built by" default for the construction portfolio
export const constructionBrand = async (agencyId) => {
  const s = await AgencySettings.findOne({ agencyId }).select("constructionBrandName agencyName").lean();
  if (s?.constructionBrandName || s?.agencyName) return s.constructionBrandName || s.agencyName;
  return (await Agency.findById(agencyId).select("name").lean())?.name ?? "";
};
