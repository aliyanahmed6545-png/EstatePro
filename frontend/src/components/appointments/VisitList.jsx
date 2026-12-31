import { Link } from "react-router";
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_STATUS_TONES, formatTime, formatVisitDay } from "../../utils/appointment.js";
import Badge from "../ui/Badge.jsx";

// A short list of visits, used on the lead page, the agent's Appointments tab and the agent dashboard.
// show: which second line to print — "customer" (default) or "listing" (when the customer is already known)
export default function VisitList({ appointments, base, show = "customer", showAgent = true, testId }) {
  return (
    <ul className="flex flex-col divide-y divide-line-soft" data-testid={testId}>
      {appointments.map((a) => (
        <li key={a._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3">
          <div className="min-w-0">
            <Link to={`${base}/${a._id}`} className="font-semibold text-ink hover:text-primary">
              <span className="tabular-nums">{formatTime(a.scheduledAt)}</span> · {formatVisitDay(a.scheduledAt)}
            </Link>
            <p className="break-words text-[13px] text-muted">
              {show === "customer" ? a.customerName : a.listingSnapshot?.referenceCode ? `${a.listingSnapshot.referenceCode} · ${a.listingSnapshot.title}` : "No listing"}
              {showAgent && a.assignedAgent?.name ? ` · ${a.assignedAgent.name}` : ""}
            </p>
          </div>
          <Badge tone={APPOINTMENT_STATUS_TONES[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
        </li>
      ))}
    </ul>
  );
}
