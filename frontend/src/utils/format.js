// Business timezone from CLAUDE.md: dates are stored in UTC and shown in Pakistan time
export const TIMEZONE = "Asia/Karachi";

// "Thursday, 10 December 2026"
export const formatLongDate = (date = new Date()) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));

// "10 Dec 2026, 4:18 pm"
export const formatDateTime = (date) => {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(date));
};

// "Good morning" / "Good afternoon" / "Good evening", using Pakistan time
export const greeting = (date = new Date()) => {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(date)
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

// "Raja Aliyan" → "R"
export const initial = (name = "") => name.trim().charAt(0).toUpperCase() || "?";

// "admin" → "Admin"
export const roleLabel = (role) => (role === "admin" ? "Admin" : role === "agent" ? "Agent" : role);

// "11 Dec 2026" in Pakistan time (public website dates)
export const formatDate = (date) =>
  date ? new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, day: "numeric", month: "short", year: "numeric" }).format(new Date(date)) : "";
