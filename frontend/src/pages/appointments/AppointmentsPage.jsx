import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import { listAppointments } from "../../services/appointmentService.js";
import { listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUS_TONES,
  formatTime,
  formatVisitDay,
} from "../../utils/appointment.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import WeekCalendar from "../../components/appointments/WeekCalendar.jsx";

const VIEWS = [
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "calendar", label: "Calendar" },
];
const PAGE_SIZE = 20;
const filterClass = "min-h-11 min-w-0 flex-[1_1_150px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";
const linkButton =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-semibold text-primary no-underline hover:bg-subtle hover:no-underline";

// /admin/appointments and /agent/appointments (agents: only their own visits, enforced by the server)
export default function AppointmentsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const base = isAdmin ? "/admin/appointments" : "/agent/appointments";
  const flash = useLocation().state?.notice ?? "";
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some((v) => v.key === params.get("view")) ? params.get("view") : "today";

  const [filters, setFilters] = useState({ status: "", assignedAgent: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ appointments: [], statusCounts: {}, pagination: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [agents, setAgents] = useState([]);

  useEffect(() => {
    if (!isAdmin) return;
    listAgents({ limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  useEffect(() => {
    if (view === "calendar") return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    listAppointments({ ...filters, view, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(setResult)
      .catch((e) => e.name !== "CanceledError" && setLoadError(getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [filters, page, view, reloadKey]);

  const setView = (key) => {
    setParams(key === "today" ? {} : { view: key }, { replace: true });
    setPage(1);
  };
  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };
  const hasFilters = Boolean(filters.assignedAgent || filters.from || filters.to);

  const { appointments, statusCounts, pagination } = result;
  const allCount = Object.values(statusCounts ?? {}).reduce((a, b) => a + b, 0);
  const emptyText = { today: "No visits today", upcoming: "No upcoming visits", past: "No past visits" }[view];

  return (
    <>
      <PageHeader
        title={isAdmin ? "Appointments" : "My appointments"}
        subtitle={isAdmin ? "Property visits with customers. Schedule a visit from a lead's page." : "Your property visits"}
        actions={
          isAdmin && (
            <Link to="/admin/leads" className={linkButton}>
              Schedule from a lead
            </Link>
          )
        }
      />
      <Alert tone="success" className="mb-4">
        {flash}
      </Alert>

      {/* View tabs */}
      <div role="tablist" aria-label="Appointment views" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            role="tab"
            aria-selected={view === v.key}
            onClick={() => setView(v.key)}
            className={`-mb-px min-h-11 shrink-0 cursor-pointer border-b-2 px-4 text-sm font-semibold ${
              view === v.key ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {isAdmin && (
        <div className="mb-3 flex flex-wrap gap-2.5">
          <select aria-label="Filter by agent" value={filters.assignedAgent} onChange={setFilter("assignedAgent")} className={filterClass}>
            <option value="">All agents</option>
            {agents.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
                {a.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </div>
      )}

      {view === "calendar" ? (
        <WeekCalendar base={base} agentFilter={filters.assignedAgent} />
      ) : (
        <>
          {/* Status chips with counts */}
          <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by status">
            {[["", "All", allCount], ...APPOINTMENT_STATUSES.map((s) => [s, APPOINTMENT_STATUS_LABELS[s], statusCounts?.[s] ?? 0])].map(([value, label, count]) => {
              const active = filters.status === value;
              return (
                <button
                  key={value || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFilters((f) => ({ ...f, status: value }));
                    setPage(1);
                  }}
                  className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold ${
                    active ? "border-primary bg-primary text-white" : "border-line bg-white text-ink-soft hover:bg-subtle"
                  }`}
                >
                  {label}
                  <span className={`tabular-nums ${active ? "text-white/80" : "text-muted"}`}>{count}</span>
                </button>
              );
            })}
          </div>

          {view !== "today" && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="visit-from">
                From date
              </label>
              <input id="visit-from" type="date" value={filters.from} max={filters.to || undefined} onChange={setFilter("from")} className={`${filterClass} sm:w-40`} />
              <span className="text-muted" aria-hidden="true">
                –
              </span>
              <label className="sr-only" htmlFor="visit-to">
                To date
              </label>
              <input id="visit-to" type="date" value={filters.to} min={filters.from || undefined} onChange={setFilter("to")} className={`${filterClass} sm:w-40`} />
              {hasFilters && (
                <Button variant="link" onClick={() => setFilters((f) => ({ ...f, assignedAgent: "", from: "", to: "" }))}>
                  Clear filters
                </Button>
              )}
            </div>
          )}

          <section className="overflow-hidden rounded-[10px] border border-line bg-white">
            {loadError ? (
              <div className="flex flex-col items-start gap-3 p-6">
                <Alert>{loadError}</Alert>
                <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                  Try again
                </Button>
              </div>
            ) : loading && appointments.length === 0 ? (
              <p className="flex items-center gap-2 p-6 text-muted" role="status">
                <Spinner size={18} /> Loading visits…
              </p>
            ) : appointments.length === 0 ? (
              <div className="p-8 text-center">
                <p className="font-semibold">{filters.status || hasFilters ? "Nothing matches these filters" : emptyText}</p>
                <p className="mt-1 text-muted">{isAdmin ? "Open a lead and use “Schedule visit”." : "Visits the Admin schedules for you appear here."}</p>
              </div>
            ) : (
              <>
                <ul className={`divide-y divide-line-soft md:hidden ${loading ? "opacity-60" : ""}`} data-testid="visit-cards">
                  {appointments.map((a) => (
                    <li key={a._id} className="p-4 text-[13px]">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold tabular-nums text-ink">
                          {formatTime(a.scheduledAt)}
                          <span className="font-normal text-muted"> · {formatVisitDay(a.scheduledAt)}</span>
                        </p>
                        <Badge tone={APPOINTMENT_STATUS_TONES[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
                      </div>
                      <Link to={`${base}/${a._id}`} className="mt-1 block break-words text-[15px] font-semibold text-ink hover:text-primary">
                        {a.customerName}
                      </Link>
                      <p className="tabular-nums text-muted">{formatPhone(a.customerPhone)}</p>
                      <p className="mt-1 break-words text-ink-soft">
                        {a.listingSnapshot?.referenceCode ? `${a.listingSnapshot.referenceCode} · ${a.listingSnapshot.title}` : "No listing"}
                        {isAdmin && a.assignedAgent ? ` · ${a.assignedAgent.name}` : ""}
                      </p>
                      <Link to={`${base}/${a._id}`} className={`${linkButton} mt-3 w-full`}>
                        Open
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className={`relative hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
                  <table className="w-full border-collapse text-[13px]">
                    <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
                      <tr>
                        {["When", "Customer", "Listing", isAdmin && "Agent", "Status", ""]
                          .filter((h) => h !== false)
                          .map((h, i) => (
                            <th key={i} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                              {h || <span className="sr-only">Actions</span>}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {appointments.map((a) => (
                        <tr key={a._id} className="border-b border-line-soft last:border-0">
                          <td className="whitespace-nowrap px-4 py-3">
                            <p className="font-semibold tabular-nums">{formatTime(a.scheduledAt)}</p>
                            <p className="text-muted">{formatVisitDay(a.scheduledAt)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Link to={`${base}/${a._id}`} className="font-semibold text-ink hover:text-primary">
                              {a.customerName}
                            </Link>
                            <p className="tabular-nums text-muted">{formatPhone(a.customerPhone)}</p>
                          </td>
                          <td className="max-w-[260px] px-4 py-3">
                            {a.listingSnapshot?.referenceCode ? `${a.listingSnapshot.referenceCode} · ${a.listingSnapshot.title}` : <span className="text-muted">No listing</span>}
                          </td>
                          {isAdmin && <td className="whitespace-nowrap px-4 py-3">{a.assignedAgent?.name ?? "—"}</td>}
                          <td className="whitespace-nowrap px-4 py-3">
                            <Badge tone={APPOINTMENT_STATUS_TONES[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2 text-right">
                            <Link to={`${base}/${a._id}`} className="inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                              Open
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {pagination && pagination.total > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-muted">
              <p>
                Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
