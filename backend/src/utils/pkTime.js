// Module 8 — Pakistan (Asia/Karachi) calendar helpers for dashboards and reports.
// Pakistan is UTC+05:00 all year (no daylight saving), so a fixed offset is exact.
// MongoDB stores every date in UTC; we only convert at the edges (filters and grouping).

export const TIMEZONE = "Asia/Karachi";
const DAY_MS = 24 * 60 * 60 * 1000;

// "2026-12-11" → the UTC instant when that day starts in Karachi (2026-12-10T19:00:00Z)
export const pkDayStart = (day) => new Date(`${day}T00:00:00+05:00`);

// Today's Karachi date as "YYYY-MM-DD"
export const pkToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(now);

export const todayRange = (now = new Date()) => {
  const start = pkDayStart(pkToday(now));
  return { start, end: new Date(start.getTime() + DAY_MS) };
};

// "2026-12" → "2026-07" when n = -5
export const addMonths = (ym, n) => {
  const [y, m] = ym.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
};

// Start of this Karachi month (as a UTC instant)
export const pkMonthStart = (now = new Date()) => pkDayStart(`${pkToday(now).slice(0, 7)}-01`);

// Every month between two "YYYY-MM" values, inclusive: used to fill months that had 0 rows
export const monthsBetween = (fromYm, toYm) => {
  const out = [];
  for (let ym = fromYm; ym <= toYm && out.length < 60; ym = addMonths(ym, 1)) out.push(ym);
  return out;
};

// "2026-12" → "Dec 2026"
export const monthLabel = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
};

export { DAY_MS };
