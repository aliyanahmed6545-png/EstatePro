// Labels and Pakistan-time helpers for appointments (Module 7).
// Every date is SHOWN with timeZone "Asia/Karachi", so a visitor's computer clock or timezone
// never changes what staff see. Pakistan has no daylight saving: it is always UTC+05:00.
import { TIMEZONE } from "./format.js";

export const APPOINTMENT_STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  rescheduled: "Rescheduled",
};
export const APPOINTMENT_STATUS_TONES = { pending: "brass", confirmed: "green", completed: "blue", cancelled: "gray", rescheduled: "purple" };
export const APPOINTMENT_STATUSES = Object.keys(APPOINTMENT_STATUS_LABELS);
export const isOpen = (status) => status === "pending" || status === "confirmed";

export const DURATION_OPTIONS = [30, 45, 60, 90, 120].map((m) => ({ value: String(m), label: m < 60 ? `${m} min` : `${m / 60} hour${m === 60 ? "" : "s"}`.replace("1.5 hours", "1½ hours") }));

const fmt = (options) => new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, ...options });

// "3:30 pm"
export const formatTime = (date) => fmt({ hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(date));
// "Sat, 20 Dec 2026"
export const formatVisitDay = (date) => fmt({ weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(date));
// "Sat, 20 Dec 2026 · 3:30 pm – 4:30 pm"
export const formatVisitRange = (a) => `${formatVisitDay(a.scheduledAt)} · ${formatTime(a.scheduledAt)} – ${formatTime(a.endsAt)}`;

// Pakistan calendar day of a date, "2026-12-20"
export const pkDay = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date(date));
// Pakistan clock time, "15:30"
export const pkClock = (date) => new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(date));

// Day arithmetic on "YYYY-MM-DD" strings (done at noon UTC, so no timezone can shift the day)
export const addDays = (day, n) => new Date(new Date(`${day}T12:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);
// Monday of the week that contains `day`
export const weekStart = (day) => {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, weekday === 0 ? -6 : 1 - weekday);
};
// "Mon 14" style label for a "YYYY-MM-DD"
export const dayLabel = (day, options = { weekday: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(`${day}T12:00:00Z`));
