// Module 1 — filters that live in the URL.
//
// Why the URL and not useState? Because then:
//   • a customer can copy the link (/plots?society=Taxila%20Gardens&isCorner=true) and send it on WhatsApp,
//   • Back / Forward and page refresh keep the filters,
//   • the page simply reads the URL → calls the API with the same values.
// readFilters() keeps only keys and values the API accepts, so a hand-edited URL never causes an error.

import { PROPERTY_TYPE_LABELS, AREA_UNIT_LABELS } from "./property.js";
import { UNIT_TYPE_LABELS } from "./project.js";

const number = (v) => (/^\d+(\.\d+)?$/.test(v) ? v : null);
const oneOf = (list) => (v) => (list.includes(v) ? v : null);
const text = (v) => (v && v.length <= 60 ? v : null);
const yes = (v) => (v === "true" ? v : null);
const page = (v) => (/^[1-9]\d{0,4}$/.test(v) ? v : null);

export const LISTING_FILTERS = {
  search: (v) => (v && v.length <= 100 ? v : null),
  purpose: oneOf(["sale", "rent"]),
  propertyType: oneOf(Object.keys(PROPERTY_TYPE_LABELS)),
  city: text,
  society: text,
  phase: text,
  block: text,
  minPrice: number,
  maxPrice: number,
  minArea: number,
  maxArea: number,
  areaUnit: oneOf(Object.keys(AREA_UNIT_LABELS)),
  minBedrooms: oneOf(["1", "2", "3", "4", "5"]),
  plotCategory: oneOf(["residential", "commercial"]),
  isCorner: yes,
  isParkFacing: yes,
  isMainRoadFacing: yes,
  possession: oneOf(["available", "not_available"]),
  developmentStatus: oneOf(["developed", "under_development"]),
  sort: oneOf(["newest", "price_asc", "price_desc", "size_asc", "size_desc"]),
  page,
};

export const UNIT_FILTERS = {
  unitType: oneOf(Object.keys(UNIT_TYPE_LABELS)),
  floor: (v) => (/^-?\d{1,3}$/.test(v) ? v : null),
  purpose: oneOf(["sale", "rent"]),
  availabilityStatus: oneOf(["available", "reserved", "sold", "rented", "unavailable"]),
  sort: oneOf(["unit", "price_asc", "price_desc", "size_asc", "size_desc", "newest"]),
  page,
};

export const PROJECT_FILTERS = {
  city: text,
  society: text,
  status: oneOf(["upcoming", "under_construction", "completed", "on_hold", "cancelled"]),
  projectType: oneOf(["housing_society", "residential_project", "apartment_building", "commercial_plaza", "shopping_mall", "villas", "residential_community", "other"]),
  page,
};

// URLSearchParams → a clean object for the API
export const readFilters = (params, rules) => {
  const out = {};
  for (const [key, check] of Object.entries(rules)) {
    const value = params.get(key);
    const ok = value != null ? check(value.trim()) : null;
    if (ok) out[key] = ok;
  }
  return out;
};

// Agency locations → dropdown options "Taxila Gardens, Taxila" (value "Taxila|Taxila Gardens")
export const societyOptions = (locations) =>
  (locations ?? []).flatMap((c) => (c.societies ?? []).map((s) => ({ value: `${c.city}|${s.name}`, label: `${s.name}, ${c.city}` })));

// The cascading lists for the filter sidebar: cities → societies of the chosen city → phases → blocks
export const locationLevels = (locations, { city, society, phase }) => {
  const cityDoc = (locations ?? []).find((c) => c.city === city);
  const societyDoc = cityDoc?.societies?.find((s) => s.name === society);
  const phaseDoc = societyDoc?.phases?.find((p) => p.name === phase);
  return {
    cities: (locations ?? []).map((c) => c.city),
    societies: cityDoc?.societies?.map((s) => s.name) ?? [],
    phases: societyDoc?.phases?.map((p) => p.name) ?? [],
    blocks: phaseDoc ? phaseDoc.blocks ?? [] : societyDoc?.blocks ?? [],
  };
};

// Price choices for the min/max dropdowns (sale vs monthly rent)
export const SALE_PRICES = [2_500_000, 5_000_000, 7_500_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000, 50_000_000, 100_000_000];
export const RENT_PRICES = [15_000, 25_000, 40_000, 60_000, 100_000, 150_000, 250_000, 500_000];
