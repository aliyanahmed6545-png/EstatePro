import { useEffect, useState } from "react";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import { Card, BarList, ColumnChart, TableView, LoadingBlock, KpiCard, CHART } from "../../components/dashboard/DashboardParts.jsx";
import { getReports } from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import { pkDay, addDays } from "../../utils/appointment.js";
import { LEAD_STATUS_LABELS, INQUIRY_TYPE_LABELS, SOURCE_LABELS } from "../../utils/lead.js";
import { APPOINTMENT_STATUS_LABELS } from "../../utils/appointment.js";
import { PROPERTY_TYPE_LABELS, AVAILABILITY_LABELS } from "../../utils/property.js";
import { PROJECT_STATUS_LABELS, UNIT_TYPE_LABELS } from "../../utils/project.js";

// Module 8 — Reports (Admin). GET /api/reports?from=&to= (Pakistan calendar days).
// Leads and visits follow the date range; stock (properties, projects, units) is always "today".

const rowsFrom = (counts, labels) => Object.entries(labels).map(([key, label]) => ({ key, label, value: counts?.[key] ?? 0 }));

const PRESETS = [
  { key: "30d", label: "Last 30 days", range: (t) => ({ from: addDays(t, -29), to: t }) },
  { key: "6m", label: "Last 6 months", range: (t) => ({ from: "", to: "" }) }, // the server's default
  { key: "year", label: "This year", range: (t) => ({ from: `${t.slice(0, 4)}-01-01`, to: t }) },
];

export default function ReportsPage() {
  const today = pkDay();
  const [range, setRange] = useState({ from: "", to: "" }); // applied range ("" = server default)
  const [draft, setDraft] = useState({ from: "", to: "" });
  const [state, setState] = useState({ loading: true, error: "", data: null });

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "" }));
    getReports(range, { signal: controller.signal })
      .then((data) => {
        setState({ loading: false, error: "", data });
        setDraft({ from: data.range.from, to: data.range.to });
      })
      .catch((e) => e.name !== "CanceledError" && setState((s) => ({ loading: false, error: getErrorMessage(e), data: s.data })));
    return () => controller.abort();
  }, [range]);

  const apply = (event) => {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) return setState((s) => ({ ...s, error: "'From' must be before 'To'" }));
    setRange({ ...draft });
  };

  const r = state.data;
  const leadsPerAgent = r?.leads.perAgent.map((a) => ({ ...a, name: a.name })) ?? [];

  return (
    <>
      <PageHeader title="Reports" subtitle="Numbers straight from the database · Pakistan time (Asia/Karachi)" />

      <form onSubmit={apply} className="mb-4 flex flex-wrap items-end gap-3 rounded-[10px] border border-line bg-white p-4" aria-label="Date range">
        <TextField label="From" type="date" max={today} value={draft.from} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} className="w-full min-[480px]:w-44" />
        <TextField label="To" type="date" value={draft.to} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} className="w-full min-[480px]:w-44" />
        <Button type="submit">Apply</Button>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Button key={p.key} variant="secondary" onClick={() => setRange(p.range(today))}>
              {p.label}
            </Button>
          ))}
        </div>
      </form>

      <Alert>{state.error}</Alert>
      {state.loading && !r && <LoadingBlock text="Loading reports…" />}

      {r && (
        <div className={`flex flex-col gap-4 ${state.loading ? "opacity-60" : ""}`} data-testid="reports" aria-busy={state.loading}>
          <p className="text-muted" data-testid="report-range">
            Showing leads and visits from <strong className="text-ink">{r.range.from}</strong> to <strong className="text-ink">{r.range.to}</strong>.
          </p>

          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-4">
            <KpiCard testId="rep-leads" label="Leads in range" value={r.leads.total} note={`${r.leads.conversionRate}% converted`} />
            <KpiCard testId="rep-visits" label="Visits in range" value={r.appointments.total} note={`${r.appointments.completionRate}% completed (of done + cancelled)`} />
            <KpiCard label="Listings published" value={r.properties.byPublication.published} note={`${r.properties.byPublication.draft} drafts (today)`} />
            <KpiCard label="Units available" value={r.units.byAvailability.available} note={`${r.units.byAvailability.sold} sold (today)`} />
          </div>

          <Card title="Monthly inquiries">
            <ColumnChart data={r.leads.monthly} xKey="label" series={[{ key: "count", name: "Inquiries", color: CHART.main }]} testId="report-monthly" ariaLabel="Inquiries per month in the selected range" />
            <TableView caption="Monthly inquiries" columns={[{ key: "label", label: "Month" }, { key: "count", label: "Inquiries", numeric: true }]} rows={r.leads.monthly} />
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card title="Leads by status">
              <BarList rows={rowsFrom(r.leads.byStatus, LEAD_STATUS_LABELS)} testId="rep-leads-status" empty="No leads in this range." />
            </Card>
            <Card title="Leads by inquiry type">
              <BarList rows={rowsFrom(r.leads.byType, INQUIRY_TYPE_LABELS)} testId="rep-leads-type" empty="No leads in this range." />
            </Card>
            <Card title="Leads by source">
              <BarList rows={rowsFrom(r.leads.bySource, SOURCE_LABELS)} empty="No leads in this range." />
            </Card>
            <Card title="Appointments by status">
              <BarList rows={rowsFrom(r.appointments.byStatus, APPOINTMENT_STATUS_LABELS)} testId="rep-visits-status" empty="No visits in this range." />
            </Card>
          </div>

          <Card title="Leads per agent" testId="rep-per-agent">
            {leadsPerAgent.length === 0 ? (
              <p className="text-muted">No leads in this range.</p>
            ) : (
              <>
                <ColumnChart
                  data={leadsPerAgent}
                  xKey="name"
                  height={260}
                  series={[
                    { key: "total", name: "Leads", color: CHART.main },
                    { key: "converted", name: "Converted", color: CHART.second },
                  ]}
                  ariaLabel="Leads and converted leads per agent"
                />
                <TableView
                  caption="Leads and visits per agent"
                  columns={[{ key: "name", label: "Agent" }, { key: "total", label: "Leads", numeric: true }, { key: "converted", label: "Converted", numeric: true }, { key: "visits", label: "Visits", numeric: true }, { key: "completed", label: "Visits done", numeric: true }]}
                  rows={leadsPerAgent.map((a) => {
                    const v = r.appointments.perAgent.find((x) => String(x.agentId) === String(a.agentId));
                    return { ...a, visits: v?.total ?? 0, completed: v?.completed ?? 0 };
                  })}
                />
              </>
            )}
          </Card>

          <h2 className="mt-2 text-[18px] font-semibold">Stock today</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card title="Properties by type and status" className="lg:col-span-2">
              {r.properties.byTypeAndStatus.length === 0 ? (
                <p className="text-muted">No properties yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-[13px]" data-testid="rep-properties">
                    <thead>
                      <tr className="bg-subtle">
                        <th scope="col" className="px-3 py-2 font-semibold">Type</th>
                        {Object.entries(AVAILABILITY_LABELS).map(([k, l]) => (
                          <th key={k} scope="col" className="px-3 py-2 text-right font-semibold">{l}</th>
                        ))}
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.properties.byTypeAndStatus.map((row) => (
                        <tr key={row.type} className="border-t border-line-soft">
                          <th scope="row" className="px-3 py-2 font-medium">{PROPERTY_TYPE_LABELS[row.type] ?? row.type}</th>
                          {Object.keys(AVAILABILITY_LABELS).map((k) => (
                            <td key={k} className="px-3 py-2 text-right tabular-nums">{row.statuses[k] ?? 0}</td>
                          ))}
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">{row.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            <Card title="Projects by status">
              <BarList rows={rowsFrom(r.projects.byStatus, PROJECT_STATUS_LABELS)} testId="rep-projects" empty="No projects yet." />
            </Card>
            <Card title="Project units by availability">
              <BarList rows={rowsFrom(r.units.byAvailability, AVAILABILITY_LABELS)} testId="rep-units" empty="No project units yet." />
              {r.units.byType.length > 0 && (
                <p className="mt-3 text-[13px] text-muted">By type: {r.units.byType.map((u) => `${UNIT_TYPE_LABELS[u.type] ?? u.type} ${u.count}`).join(" · ")}</p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
