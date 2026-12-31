import { useEffect, useState } from "react";
import { Link } from "react-router";
import { listAppointments } from "../../services/appointmentService.js";
import { getErrorMessage } from "../../services/api.js";
import { APPOINTMENT_STATUS_LABELS, formatTime, pkDay, addDays, weekStart, dayLabel } from "../../utils/appointment.js";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import Spinner from "../ui/Spinner.jsx";

// Colour strip per status (same family as the status chips)
const STRIP = {
  pending: "border-l-brass bg-chip-brass/50",
  confirmed: "border-l-primary bg-chip-green/60",
  completed: "border-l-chip-blue-text bg-chip-blue/60",
  cancelled: "border-l-muted bg-chip-gray/60 line-through decoration-muted/60",
};

// A simple week calendar we build ourselves: one request for the whole week (Mon–Sun, Pakistan days),
// then the visits are grouped by day. Large screens: 7 columns. Phones and tablets: one day under another.
// Rescheduled visits are hidden here: their new visit is shown instead.
export default function WeekCalendar({ base, agentFilter = "" }) {
  const today = pkDay();
  const [monday, setMonday] = useState(weekStart(today));
  const [state, setState] = useState({ loading: true, error: "", appointments: [] });
  const sunday = addDays(monday, 6);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "" }));
    listAppointments({ view: "all", from: monday, to: sunday, assignedAgent: agentFilter, limit: 200 }, { signal: controller.signal })
      .then(({ appointments }) => setState({ loading: false, error: "", appointments: appointments.filter((a) => a.status !== "rescheduled") }))
      .catch((e) => e.name !== "CanceledError" && setState((s) => ({ ...s, loading: false, error: getErrorMessage(e) })));
    return () => controller.abort();
  }, [monday, sunday, agentFilter]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const byDay = Object.fromEntries(days.map((d) => [d, state.appointments.filter((a) => pkDay(a.scheduledAt) === d)]));
  const title = `${dayLabel(monday, { day: "numeric", month: "short" })} – ${dayLabel(sunday, { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <section aria-label="Week calendar">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold" aria-live="polite">
          {title}
        </h2>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setMonday(addDays(monday, -7))} aria-label="Previous week">
            ‹ Prev
          </Button>
          <Button variant="secondary" onClick={() => setMonday(weekStart(today))} disabled={monday === weekStart(today)}>
            This week
          </Button>
          <Button variant="secondary" onClick={() => setMonday(addDays(monday, 7))} aria-label="Next week">
            Next ›
          </Button>
        </div>
      </div>

      <Alert>{state.error}</Alert>
      {state.loading && state.appointments.length === 0 && (
        <p className="mb-2 flex items-center gap-2 text-muted" role="status">
          <Spinner size={16} /> Loading the week…
        </p>
      )}

      <div className={`grid gap-2 lg:grid-cols-7 ${state.loading ? "opacity-60" : ""}`} data-testid="week-calendar">
        {days.map((d) => {
          const list = byDay[d];
          const isToday = d === today;
          return (
            <div
              key={d}
              className={`min-w-0 rounded-[10px] border bg-white p-2.5 lg:min-h-40 ${isToday ? "border-primary" : "border-line"} ${list.length === 0 ? "max-lg:py-2" : ""}`}
              data-day={d}
            >
              <p className={`mb-1.5 text-[13px] font-semibold ${isToday ? "text-primary" : "text-ink-soft"}`}>
                {dayLabel(d, { weekday: "short", day: "numeric", month: "short" })}
                {isToday && " · Today"}
                {list.length === 0 && <span className="font-normal text-muted lg:hidden"> · no visits</span>}
              </p>
              <ul className="flex flex-col gap-1.5">
                {list.map((a) => (
                  <li key={a._id}>
                    <Link
                      to={`${base}/${a._id}`}
                      className={`block min-h-11 rounded-md border-l-4 px-2 py-1.5 text-[12px] leading-snug text-ink no-underline hover:no-underline hover:brightness-95 ${STRIP[a.status] ?? ""}`}
                      title={APPOINTMENT_STATUS_LABELS[a.status]}
                    >
                      <span className="block font-semibold tabular-nums">{formatTime(a.scheduledAt)}</span>
                      <span className="block break-words">{a.customerName}</span>
                      {a.assignedAgent && <span className="block text-muted">{a.assignedAgent.name}</span>}
                      <span className="sr-only">, {APPOINTMENT_STATUS_LABELS[a.status]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] text-muted">Times are Pakistan time. Rescheduled visits show at their new time.</p>
    </section>
  );
}
