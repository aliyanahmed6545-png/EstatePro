import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import VisitList from "../../components/appointments/VisitList.jsx";
import { Card, KpiCard, LoadingBlock } from "../../components/dashboard/DashboardParts.jsx";
import { getAgentDashboard } from "../../services/dashboardService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatLongDate, greeting } from "../../utils/format.js";
import { LEAD_STATUS_LABELS, LEAD_STATUS_TONES, inquirySummary, receivedText } from "../../utils/lead.js";
import { AVAILABILITY_LABELS, AVAILABILITY_TONES, formatPrice } from "../../utils/property.js";

// Design: AgentDashboard.dc.html. GET /api/dashboard/agent returns ONLY this agent's records:
// the server takes the agent from the login cookie and filters every query by assignedAgent.
export default function AgentDashboardPage() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", data: null });

  const load = useCallback((signal) => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    getAgentDashboard({ signal })
      .then((data) => setState({ loading: false, error: "", data }))
      .catch((e) => e.name !== "CanceledError" && setState({ loading: false, error: getErrorMessage(e), data: null }));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const d = state.data;
  const linkCls = "inline-flex min-h-11 items-center font-semibold text-primary";

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name.split(" ")[0]}`}
        subtitle={`${formatLongDate()} · your own assigned work`}
        actions={
          <Link to="/agent/profile" className="inline-flex min-h-11 items-center rounded-md border border-btn-line bg-white px-4 font-semibold text-ink no-underline hover:bg-subtle hover:no-underline">
            Edit my profile
          </Link>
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
      {state.loading && !d && <LoadingBlock text="Loading your dashboard…" />}

      {d && (
        <div className="flex flex-col gap-4" data-testid="agent-dashboard">
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-4" data-testid="kpis">
            <KpiCard testId="kpi-my-properties" label="My properties" value={d.properties.total} note={`${d.properties.available} available · ${d.properties.sold} sold${d.units.total ? ` · ${d.units.total} project units` : ""}`} to="/agent/properties" />
            <KpiCard testId="kpi-my-leads" label="My open leads" value={d.leads.open} note={`${d.leads.new} new`} to="/agent/leads" />
            <KpiCard testId="kpi-upcoming" label="Upcoming visits" value={d.appointments.upcomingWeek} note="next 7 days" to="/agent/appointments?view=upcoming" />
            <KpiCard testId="kpi-completed" label="Completed visits" value={d.appointments.completedThisMonth} note={`this month · ${d.leads.convertedThisMonth} converted`} />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card title={<span id="today-visits">Today&apos;s visits</span>} action={<Link to="/agent/appointments?view=upcoming" className={linkCls}>All my appointments</Link>}>
              {d.todayVisits.length === 0 ? (
                <p className="text-muted">No visits today.</p>
              ) : (
                <VisitList appointments={d.todayVisits} base="/agent/appointments" showAgent={false} testId="today-visits" />
              )}
              {d.upcomingVisits.length > 0 && (
                <>
                  <h3 className="mt-4 text-[14px] font-semibold text-ink-soft">Coming up</h3>
                  <VisitList appointments={d.upcomingVisits} base="/agent/appointments" showAgent={false} testId="upcoming-visits" />
                </>
              )}
            </Card>

            <Card title="My leads to follow up" action={<Link to="/agent/leads" className={linkCls}>All my leads</Link>}>
              {d.followUpLeads.length === 0 ? (
                <p className="text-muted">No open leads. New leads assigned to you will appear here.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line-soft" data-testid="follow-up-leads">
                  {d.followUpLeads.map((lead) => (
                    <li key={lead._id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                      <div className="min-w-0 flex-1 basis-48">
                        <Link to={`/agent/leads/${lead._id}`} className="font-semibold text-ink hover:text-primary">
                          {lead.customerName}
                        </Link>
                        <p className="break-words text-[13px] text-muted">
                          {inquirySummary(lead)} · {receivedText(lead.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={LEAD_STATUS_TONES[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</Badge>
                        <a href={`tel:+${lead.phoneNormalized}`} className="inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                          Call
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card title="My properties" action={<Link to="/agent/properties" className={linkCls}>All my properties</Link>}>
            {d.myProperties.length === 0 ? (
              <p className="text-muted">No properties assigned to you yet.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="my-properties">
                {d.myProperties.map((p) => (
                  <li key={p._id} className="rounded-md border border-line-soft p-3">
                    <p className="text-[12px] font-semibold text-muted">{p.referenceCode}</p>
                    <Link to={`/agent/properties/${p._id}`} className="mt-0.5 block break-words font-semibold text-ink hover:text-primary">
                      {p.title}
                    </Link>
                    <p className="mt-1 text-[13px] text-ink-soft">{formatPrice(p)}</p>
                    <div className="mt-2">
                      <Badge tone={AVAILABILITY_TONES[p.availabilityStatus]}>{AVAILABILITY_LABELS[p.availabilityStatus]}</Badge>
                    </div>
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
