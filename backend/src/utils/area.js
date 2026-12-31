// Area units used in Pakistan, and their size in square feet.
// Decision (Module 3): 1 marla = 225 sq ft, the size used by most housing societies.
// So 1 kanal = 20 marla = 4,500 sq ft. Module 8 may turn MARLA_SQFT into a setting.
export const MARLA_SQFT = 225;

export const AREA_UNITS = {
  marla: MARLA_SQFT,
  kanal: MARLA_SQFT * 20,
  sqft: 1,
  sqyd: 9, // 1 square yard = 3 ft × 3 ft
};

// { value: 5, unit: "marla" } → 1125. Stored as areaSqft so filters and sorting by size
// work even when one listing uses marla and another uses sq ft.
export const toSqft = ({ value, unit }) => Math.round(value * AREA_UNITS[unit]);
