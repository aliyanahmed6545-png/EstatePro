import { useEffect, useState } from "react";
import { Link } from "react-router";
import { listLeads } from "../../services/leadService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { LEAD_STATUS_LABELS, LEAD_STATUS_TONES, SOURCE_LABELS, inquirySummary, receivedText } from "../../utils/lead.js";
import Badge from "../ui/Badge.jsx";
import Alert from "../ui/Alert.jsx";
import Button from "../ui/Button.jsx";
import Spinner from "../ui/Spinner.jsx";

// Admin → Agents → one agent → "Leads" tab (Module 6): the leads assigned to this agent
export default function AgentLeads({ agentId }) {
  const [state, setState] = useState({ loading: true, error: "", leads: [], pagination: null });
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "" }));
    listLeads({ assignedAgent: agentId, sort: "updated", page, limit: 10 }, { signal: controller.signal })
      .then(({ leads, pagination }) => setState({ loading: false, error: "", leads, pagination }))
      .catch((e) => e.name !== "CanceledError" && setState((s) => ({ ...s, loading: false, error: getErrorMessage(e) })));
    return () => controller.abort();
  }, [agentId, page]);

  if (state.error) return <Alert>{state.error}</Alert>;
  if (state.loading && state.leads.length === 0) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={16} /> Loading leads…
      </p>
    );
  }
  if (state.leads.length === 0) {
    return (
      <div className="rounded-[10px] border border-line bg-white p-6 text-center">
        <p className="font-semibold">No leads assigned yet</p>
        <p className="mt-1 text-muted">
          Assign leads on the <Link to="/admin/leads">Leads</Link> page. Website inquiries about this agent&apos;s listings come to them automatically.
        </p>
      </div>
    );
  }
  const { pagination } = state;
  return (
    <>
      <p className="mb-3 text-muted">{pagination.total} leads, recently updated first</p>
      <ul className={`divide-y divide-line-soft rounded-[10px] border border-line bg-white ${state.loading ? "opacity-60" : ""}`} data-testid="agent-leads">
        {state.leads.map((l) => (
          <li key={l._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 p-4">
            <div className="min-w-0">
              <Link to={`/admin/leads/${l._id}`} className="font-semibold text-ink hover:text-primary">
                {l.customerName}
              </Link>
              <p className="tabular-nums text-muted">
                {formatPhone(l.phoneNormalized)} · {inquirySummary(l)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <Badge tone={LEAD_STATUS_TONES[l.status]}>{LEAD_STATUS_LABELS[l.status]}</Badge>
              {SOURCE_LABELS[l.source]} · {receivedText(l.createdAt)}
            </div>
          </li>
        ))}
      </ul>
      {pagination.totalPages > 1 && (
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" disabled={page <= 1 || state.loading} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <Button variant="secondary" disabled={page >= pagination.totalPages || state.loading} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </>
  );
}
