// Module 9 — labels and helpers for projects and units (same values as the backend models)
import { AREA_UNIT_LABELS } from "./property.js";
import { formatPKR } from "./money.js";

const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const PROJECT_TYPE_LABELS = {
  housing_society: "Housing society",
  residential_project: "Residential project",
  apartment_building: "Apartment building",
  commercial_plaza: "Commercial plaza",
  shopping_mall: "Shopping mall",
  villas: "Villas",
  residential_community: "Residential community",
  other: "Other",
};
export const PROJECT_STATUS_LABELS = {
  upcoming: "Upcoming",
  under_construction: "Under construction",
  completed: "Completed",
  on_hold: "On hold",
  cancelled: "Cancelled",
};
export const PROJECT_STATUS_TONES = { upcoming: "blue", under_construction: "brass", completed: "green", on_hold: "gray", cancelled: "gray" };
export const UNIT_TYPE_LABELS = {
  shop: "Shop",
  office: "Office",
  flat: "Flat",
  apartment: "Apartment",
  house: "House",
  villa: "Villa",
  residential_plot: "Residential plot",
  commercial_plot: "Commercial plot",
  other: "Other",
};
export const PROJECT_TYPE_OPTIONS = toOptions(PROJECT_TYPE_LABELS);
export const PROJECT_STATUS_OPTIONS = toOptions(PROJECT_STATUS_LABELS);
export const UNIT_TYPE_OPTIONS = toOptions(UNIT_TYPE_LABELS);
export const MAX_PROJECT_IMAGES = 20;
export const MAX_UNIT_IMAGES = 10;
export const COMMON_AMENITIES = ["Parking", "Lift", "Security", "Backup generator", "Mosque", "Park", "Gym", "Swimming pool", "Food court", "CCTV", "Gated community", "School"];
export const COMMON_UNIT_FEATURES = ["Corner", "Front facing", "Main road facing", "Washroom", "Kitchen", "Balcony", "Store room", "Parking space"];

export const isPlotUnit = (type) => type === "residential_plot" || type === "commercial_plot";

// 0 → "Ground", 3 → "3rd floor", -1 → "Basement 1", null → ""
export const floorLabel = (floor) => {
  if (floor === null || floor === undefined || floor === "") return "";
  const n = Number(floor);
  if (n === 0) return "Ground";
  if (n < 0) return `Basement ${-n}`;
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th";
  return `${n}${suffix} floor`;
};
export const FLOOR_OPTIONS = [
  { value: "", label: "No floor (plot)" },
  ...[-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((n) => ({ value: String(n), label: floorLabel(n) })),
];

// "Shop G-01"
export const unitName = (u) => `${UNIT_TYPE_LABELS[u.unitType] ?? "Unit"} ${u.unitNumber}`;

export const formatUnitPrice = (u) => {
  if (u.priceOnRequest) return "Price on request";
  if (!(u.price > 0)) return "No price yet";
  return formatPKR(u.price, { perMonth: u.purpose === "rent" });
};
export const formatStartingPrice = (p) => (p.priceOnRequest ? "Price on request" : p.startingPrice > 0 ? `From ${formatPKR(p.startingPrice)}` : "—");
export const formatSize = (area) => (area?.value ? `${area.value} ${AREA_UNIT_LABELS[area.unit] ?? area.unit}` : "—");

// "12 available / 40 units"
export const unitCountText = (c) => `${c?.available ?? 0} available / ${c?.total ?? 0} unit${c?.total === 1 ? "" : "s"}`;

// "Dec 2027" from a stored date
export const formatMonth = (date) => (date ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", month: "short", year: "numeric" }).format(new Date(date)) : "");
// Stored date → "YYYY-MM-DD" for <input type="date">
export const toDateInput = (date) => (date ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(date)) : "");
