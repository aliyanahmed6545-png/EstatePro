import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import TextField from "../../components/ui/TextField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import { LoadingBlock } from "../../components/dashboard/DashboardParts.jsx";
import { listActivity } from "../../services/dashboardService.js";
import { listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDateTime } from "../../utils/format.js";

// Module 8 — Activity log (Admin only): who did what, and when. Filters live in the URL, so a filtered view can be shared.

const ENTITY_LABELS = { property: "Properties & plots", lead: "Leads", appointment: "Appointments", project: "Projects", unit: "Project units", user: "Users & agents", portfolio: "Portfolio", testimonial: "Testimonials", settings: "Settings", auth: "Logins" };
const ACTION_LABELS = { create: "Created", update: "Updated", publish: "Website status", assign: "Assigned", status: "Status change", activate: "Activated / deactivated", photos: "Photos", delete: "Deleted", login: "Login" };
const ACTION_TONES = { create: "green", update: "blue", publish: "purple", assign: "brass", status: "brass", delete: "gray", login: "gray", photos: "blue", activate: "purple" };
const opts = (labels, all) => [{ value: "", label: all }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];
const KEYS = ["entityType", "action", "actor", "from", "to", "search", "page"];

export default function ActivityLogPage() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(KEYS.map((k) => [k, params.get(k) ?? ""]));
  const [search, setSearch] = useState(filters.search);
  const [people, setPeople] = useState([]);
  const [state, setState] = useState({ loading: true, error: "", activities: [], pagination: null });
  const query = params.toString();

  useEffect(() => {
    listAgents({ limit: 100 })
      .then(({ agents }) => setPeople(agents ?? []))
      .catch(() => setPeople([]));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "" }));
    listActivity({ ...Object.fromEntries(new URLSearchParams(query)), limit: 30 }, { signal: controller.signal })
      .then((data) => setState({ loading: false, error: "", ...data }))
      .catch((e) => e.name !== "CanceledError" && setState({ loading: false, error: getErrorMessage(e), activities: [], pagination: null }));
    return () => controller.abort();
  }, [query]);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };
  const page = Number(filters.page || 1);
  const pg = state.pagination;

  return (
    <>
      <PageHeader title="Activity log" subtitle="Every important change and login, newest first · Pakistan time" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilter("search", search.trim());
        }}
        className="mb-4 grid grid-cols-1 gap-3 rounded-[10px] border border-line bg-white p-4 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6"
        aria-label="Filter activity"
      >
        <SelectField label="Area" options={opts(ENTITY_LABELS, "Everything")} value={filters.entityType} onChange={(e) => setFilter("entityType", e.target.value)} />
        <SelectField label="Action" options={opts(ACTION_LABELS, "Any action")} value={filters.action} onChange={(e) => setFilter("action", e.target.value)} />
        <SelectField label="Agent" options={[{ value: "", label: "Anyone" }, ...people.map((p) => ({ value: p._id, label: p.name }))]} value={filters.actor} onChange={(e) => setFilter("actor", e.target.value)} />
        <TextField label="From" type="date" value={filters.from} onChange={(e) => setFilter("from", e.target.value)} />
        <TextField label="To" type="date" value={filters.to} onChange={(e) => setFilter("to", e.target.value)} />
        <div className="flex items-end gap-2">
          <TextField label="Search" className="flex-1" placeholder="EP-1042, name…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button type="submit" variant="secondary">
            Go
          </Button>
        </div>
      </form>

      <Alert>{state.error}</Alert>
      {state.loading && state.activities.length === 0 && <LoadingBlock />}
      {!state.loading && !state.error && state.activities.length === 0 && <p className="rounded-[10px] border border-line bg-white p-5 text-muted">No activity matches these filters.</p>}

      {state.activities.length > 0 && (
        <section className={`rounded-[10px] border border-line bg-white px-4 ${state.loading ? "opacity-60" : ""}`} aria-busy={state.loading}>
          <ul className="flex flex-col divide-y divide-line-soft" data-testid="activity-list">
            {state.activities.map((a) => (
              <li key={a._id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3">
                <div className="flex min-w-0 flex-1 basis-64 items-start gap-2.5">
                  <Badge tone={ACTION_TONES[a.action] ?? "gray"}>{ACTION_LABELS[a.action] ?? a.action}</Badge>
                  <p className="min-w-0 break-words">
                    <span className="font-semibold">{a.actorName ?? "Website"}</span> · {a.summary}
                  </p>
                </div>
                <span className="text-[13px] text-muted">{formatDateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pg && pg.pages > 1 && (
        <nav className="mt-4 flex flex-wrap items-center gap-3" aria-label="Pages">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setFilter("page", String(page - 1))}>
            Previous
          </Button>
          <span className="text-muted">
            Page {pg.page} of {pg.pages} · {pg.total} entries
          </span>
          <Button variant="secondary" disabled={page >= pg.pages} onClick={() => setFilter("page", String(page + 1))}>
            Next
          </Button>
        </nav>
      )}
    </>
  );
}
