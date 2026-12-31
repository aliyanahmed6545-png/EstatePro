import { formatPKR } from "./money.js";
// Lists and labels for properties. The values must match the backend (models/Property.js);
// the labels are what people read.

const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const PROPERTY_TYPE_LABELS = {
  house: "House",
  house_portion: "House portion",
  apartment: "Apartment",
  flat: "Flat",
  shop: "Shop",
  office: "Office",
  commercial: "Commercial",
  other: "Other",
  residential_plot: "Residential plot",
  commercial_plot: "Commercial plot",
};

// Module 4: plots share the Property collection; these helpers tell them apart
export const PLOT_TYPES = ["residential_plot", "commercial_plot"];
export const isPlotType = (type) => PLOT_TYPES.includes(type);

export const POSSESSION_LABELS = { available: "Possession available", not_available: "No possession yet" };
export const DEVELOPMENT_LABELS = { developed: "Developed", under_development: "Under development" };
export const PLOT_CATEGORY_LABELS = { residential: "Residential", commercial: "Commercial" };

// Corner / Park facing / Main road — the tags buyers look for first
export const plotTags = (plotDetails) =>
  plotDetails
    ? [
        plotDetails.isCorner && "Corner",
        plotDetails.isParkFacing && "Park facing",
        plotDetails.isMainRoadFacing && "Main road",
      ].filter(Boolean)
    : [];

// "Plot 214, Street 7"
export const plotAddress = (plotDetails) =>
  [plotDetails?.plotNumber && `Plot ${plotDetails.plotNumber}`, plotDetails?.streetNumber && `Street ${plotDetails.streetNumber}`]
    .filter(Boolean)
    .join(", ");

export const PURPOSE_LABELS = { sale: "For sale", rent: "For rent" };

export const AVAILABILITY_LABELS = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  rented: "Rented",
  unavailable: "Unavailable",
};

export const PUBLICATION_LABELS = { draft: "Draft", published: "Published", archived: "Archived" };

export const AREA_UNIT_LABELS = { marla: "Marla", kanal: "Kanal", sqft: "Sq ft", sqyd: "Sq yd" };

export const PROPERTY_TYPE_OPTIONS = toOptions(PROPERTY_TYPE_LABELS).filter((o) => !isPlotType(o.value)); // buildings
export const PLOT_TYPE_OPTIONS = toOptions(PROPERTY_TYPE_LABELS).filter((o) => isPlotType(o.value));
export const POSSESSION_OPTIONS = [
  { value: "available", label: "Available" },
  { value: "not_available", label: "Not available yet" },
];
export const DEVELOPMENT_OPTIONS = toOptions(DEVELOPMENT_LABELS);
export const PURPOSE_OPTIONS = toOptions(PURPOSE_LABELS);
export const AVAILABILITY_OPTIONS = toOptions(AVAILABILITY_LABELS);
export const PUBLICATION_OPTIONS = toOptions(PUBLICATION_LABELS);
export const AREA_UNIT_OPTIONS = toOptions(AREA_UNIT_LABELS);

// Chip colours (Badge tones) for each status
export const AVAILABILITY_TONES = { available: "green", reserved: "brass", sold: "gray", rented: "blue", unavailable: "gray" };
export const PUBLICATION_TONES = { draft: "brass", published: "green", archived: "gray" };

// Quick-pick features for the form; staff can also type their own
export const COMMON_FEATURES = [
  "Car porch",
  "Gas",
  "Electricity",
  "Water",
  "Servant quarter",
  "Drawing room",
  "Lawn",
  "Corner",
  "Park facing",
  "Main road",
  "Solar",
  "Basement",
];

export const COMMON_PLOT_FEATURES = [
  "Boundary wall",
  "Gas available",
  "Electricity available",
  "Water available",
  "Sewerage",
  "Near mosque",
  "Near school",
  "Near market",
  "Wide street",
  "Level ground",
];

// Decision 1: what an assigned Agent may change (the backend enforces the same list)
export const AGENT_EDITABLE_FIELDS = [
  "availabilityStatus",
  "description",
  "features",
  "bedrooms",
  "bathrooms",
  "floors",
  "furnished",
  "ownerDetails",
  "plotDetails",
];

export const MAX_IMAGES = 15;

// PKR the way Pakistani buyers read it:
//   15000000 → "PKR 1.5 Crore", 7300000 → "PKR 73 Lakh", 45000 → "PKR 45,000"
// Rent prices get "/ month". "Price on request" replaces the number.
export const formatPrice = (property) => {
  if (!property) return "";
  if (property.priceOnRequest) return "Price on request";
  if (property.price == null || property.price === 0) return "No price yet";
  return formatPKR(property.price, { perMonth: property.purpose === "rent" }); // one shared Lakh/Crore formatter
};

// Full number for forms and staff views: 15000000 → "1,50,00,000"
export const formatPkrDigits = (value) =>
  value == null || value === "" ? "" : Number(value).toLocaleString("en-PK");

// { value: 5, unit: "marla" } → "5 Marla"
export const formatArea = (area) => (area?.value ? `${area.value} ${AREA_UNIT_LABELS[area.unit] ?? area.unit}` : "");

// "Taxila Gardens, Phase 1, Block A"
export const formatLocation = (location, { withCity = false } = {}) =>
  location
    ? [location.society, location.phase, location.block, withCity ? location.city : null].filter(Boolean).join(", ")
    : "";

// "3 beds · 3 baths · 5 Marla" (plots: "Residential · Corner · 8 Marla")
export const formatFacts = (property) =>
  [
    property.plotDetails ? PLOT_CATEGORY_LABELS[property.plotDetails.plotCategory] : null,
    ...plotTags(property.plotDetails),
    property.bedrooms ? `${property.bedrooms} bed${property.bedrooms === 1 ? "" : "s"}` : null,
    property.bathrooms ? `${property.bathrooms} bath${property.bathrooms === 1 ? "" : "s"}` : null,
    formatArea(property.area),
  ]
    .filter(Boolean)
    .join(" · ");

export const coverImage = (property) => property?.images?.find((img) => img.isCover) ?? property?.images?.[0] ?? null;

// Smaller Cloudinary copy for thumbnails: insert a resize step into the URL
export const thumbnailUrl = (url, width = 160) =>
  url?.includes("/image/upload/") ? url.replace("/image/upload/", `/image/upload/c_fill,w_${width},h_${Math.round(width * 0.75)},q_auto,f_auto/`) : url;
