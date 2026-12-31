import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import VisitList from "../../components/appointments/VisitList.jsx";
import { Card, KpiCard, BarList, ColumnChart, TableView, LoadingBlock, CHART } from "../../components/dashboard/DashboardParts.jsx";
import { getAdminDashboard } from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatLongDate, greeting, formatDateTime } from "../../utils/format.js";
import { LEAD_STATUS_LABELS, LEAD_STATUS_TONES, inquirySummary, receivedText } from "../../utils/lead.js";

// Design: AdminDashboard.dc.html — KPI cards, inquiries per month, leads by status, latest leads, today's visits.
// Every number comes from GET /api/dashboard/admin (MongoDB aggregations).

// Design groups "Not interested" and "Lost" into one bar
const statusRows = (byStatus) => [
  ...["new", "contacted", "interested", "visit_scheduled", "converted"].map((s) => ({ key: s, label: LEAD_STATUS_LABELS[s], value: byStatus[s] ?? 0 })),
  { key: "closed", label: "Not interested / lost", value: (byStatus.not_interested ?? 0) + (byStatus.lost ?? 0) },
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", data: null });

  const load = useCallback((signal) => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    getAdminDashboard({ signal })
      .then((data) => setState({ loading: false, error: "", data }))
      .catch((e) => e.name !== "CanceledError" && setState({ loading: false, error: getErrorMessage(e), data: null }));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const d = state.data;
  const months = d?.monthlyInquiries.map((m, i, all) => ({ ...m, label: i === all.length - 1 ? `${m.label.slice(0, 3)} (so far)` : m.label.slice(0, 3) }));

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`${greeting()}, ${user.name.split(" ")[0]} · ${formatLongDate()} · Asia/Karachi`}
        actions={
          <>
            <Link to="/admin/reports" className="inline-flex min-h-11 items-center rounded-md border border-btn-line bg-white px-4 font-semibold text-ink no-underline hover:bg-subtle hover:no-underline">
              Reports
            </Link>
            <Link to="/admin/leads" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline">
              View leads
            </Link>
          </>
        }
      />

      {state.error && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Alert>{state.error}</Alert>
          <Button variant="secondary" onClick={() => load()}>
            Try again
          </Button>
        </div>
      )}
      {state.loading && !d && <LoadingBlock text="Loading dashboard…" />}

      {d && (
        <div className="flex flex-col gap-4" data-testid="admin-dashboard">
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6" data-testid="kpis">
            <KpiCard testId="kpi-properties" label="Properties" value={d.properties.total} note={`${d.properties.available} available · ${d.properties.sold} sold · ${d.properties.rented} rented`} to="/admin/properties" />
            <KpiCard testId="kpi-units" label="Project units available" value={d.units.available} note={`in ${d.units.projectsWithAvailable} of ${d.projects.total} project${d.projects.total === 1 ? "" : "s"}`} to="/admin/projects" />
            <KpiCard testId="kpi-new-leads" label="New leads" value={d.leads.new} note={`${d.leads.newUnassigned} not assigned yet`} to="/admin/leads?status=new" />
            <KpiCard testId="kpi-visits" label="Pending visits" value={d.appointments.pending} note={`${d.appointments.today} today`} to="/admin/appointments" />
            <KpiCard testId="kpi-construction" label="Construction inquiries" value={d.leads.constructionThisMonth} note="this month" to="/admin/leads/construction" />
            <KpiCard testId="kpi-agents" label="Active agents" value={d.agents.active} note={`${d.agents.inactive} deactivated`} to="/admin/agents" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card title="Inquiries per month" className="xl:col-span-2" testId="monthly-card">
              <ColumnChart data={months} xKey="label" series={[{ key: "count", name: "Inquiries", color: CHART.main }]} testId="monthly-chart" ariaLabel="Inquiries per month, last 6 months" />
              <TableView caption="Inquiries per month" columns={[{ key: "label", label: "Month" }, { key: "count", label: "Inquiries", numeric: true }]} rows={d.monthlyInquiries} />
            </Card>
            <Card title="Leads by status" action={<Link to="/admin/leads" className="inline-flex min-h-11 items-center font-semibold text-primary">All leads</Link>}>
              <BarList rows={statusRows(d.leads.byStatus)} testId="leads-by-status" empty="No leads yet." />
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card title="Latest leads" className="xl:col-span-2" action={<Link to="/admin/leads" className="inline-flex min-h-11 items-center font-semibold text-primary">View all</Link>}>
              {d.latestLeads.length === 0 ? (
                <p className="text-muted">No leads yet. Website inquiries will appear here.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line-soft" data-testid="latest-leads">
                  {d.latestLeads.map((lead) => (
                    <li key={lead._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                      <div className="min-w-0 flex-1 basis-56">
                        <Link to={`/admin/leads/${lead._id}`} className="font-semibold text-ink hover:text-primary">
                          {lead.customerName}
                        </Link>
                        <p className="break-words text-[13px] text-muted">
                          {inquirySummary(lead)} · {lead.assignedAgent?.name ?? "Not assigned"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[13px] text-muted">{receivedText(lead.createdAt)}</span>
                        <Badge tone={LEAD_STATUS_TONES[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Today's visits" action={<Link to="/admin/appointments" className="inline-flex min-h-11 items-center font-semibold text-primary">Calendar</Link>}>
              {d.todayVisits.length === 0 ? <p className="text-muted">No visits today.</p> : <VisitList appointments={d.todayVisits} base="/admin/appointments" testId="admin-today-visits" />}
            </Card>
          </div>

          <Card title="Recent activity" action={<Link to="/admin/activity" className="inline-flex min-h-11 items-center font-semibold text-primary">Activity log</Link>}>
            {d.recentActivity.length === 0 ? (
              <p className="text-muted">Nothing recorded yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line-soft" data-testid="recent-activity">
                {d.recentActivity.map((a) => (
                  <li key={a._id} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
                    <span className="min-w-0 break-words">
                      <span className="font-semibold">{a.actorName ?? "Website"}</span> · {a.summary}
                    </span>
                    <span className="text-[13px] text-muted">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
