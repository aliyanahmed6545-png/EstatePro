import { useEffect, useState } from "react";
import { listAppointments } from "../../services/appointmentService.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../ui/Alert.jsx";
import Button from "../ui/Button.jsx";
import Spinner from "../ui/Spinner.jsx";
import VisitList from "./VisitList.jsx";

// Admin → Agents → one agent → "Appointments" tab (Module 7)
export default function AgentVisits({ agentId }) {
  const [view, setView] = useState("upcoming");
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: "", appointments: [], pagination: null });

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "" }));
    listAppointments({ assignedAgent: agentId, view, page, limit: 10 }, { signal: controller.signal })
      .then(({ appointments, pagination }) => setState({ loading: false, error: "", appointments, pagination }))
      .catch((e) => e.name !== "CanceledError" && setState((s) => ({ ...s, loading: false, error: getErrorMessage(e) })));
    return () => controller.abort();
  }, [agentId, view, page]);

  const { pagination } = state;
  return (
    <>
      <div className="mb-3 flex gap-2" role="group" aria-label="Which visits">
        {[
          ["upcoming", "Upcoming"],
          ["past", "Past"],
        ].map(([key, label]) => (
          <Button
            key={key}
            variant={view === key ? "primary" : "secondary"}
            aria-pressed={view === key}
            onClick={() => {
              setView(key);
              setPage(1);
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <Alert>{state.error}</Alert>
      {state.loading && state.appointments.length === 0 ? (
        <p className="flex items-center gap-2 text-muted" role="status">
          <Spinner size={16} /> Loading visits…
        </p>
      ) : state.appointments.length === 0 ? (
        !state.error && (
          <div className="rounded-[10px] border border-line bg-white p-6 text-center">
            <p className="font-semibold">{view === "upcoming" ? "No upcoming visits" : "No past visits"}</p>
            <p className="mt-1 text-muted">Schedule visits from a lead&apos;s page.</p>
          </div>
        )
      ) : (
        <div className={`rounded-[10px] border border-line bg-white px-4 ${state.loading ? "opacity-60" : ""}`}>
          <VisitList appointments={state.appointments} base="/admin/appointments" showAgent={false} testId="agent-visits" />
        </div>
      )}
      {pagination?.totalPages > 1 && (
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
