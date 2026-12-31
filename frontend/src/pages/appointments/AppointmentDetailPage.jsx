import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import {
  getAppointment,
  updateAppointment,
  confirmAppointment,
  rescheduleAppointment,
  cancelAppointment,
  completeAppointment,
  addAppointmentNote,
  isClash,
  clashList,
} from "../../services/appointmentService.js";
import { listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { formatDateTime } from "../../utils/format.js";
import { isPlotType } from "../../utils/property.js";
import { LEAD_STATUS_LABELS, LEAD_STATUS_OPTIONS, whatsappLink } from "../../utils/lead.js";
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUS_TONES,
  DURATION_OPTIONS,
  formatVisitRange,
  formatVisitDay,
  formatTime,
  isOpen,
  pkDay,
  pkClock,
} from "../../utils/appointment.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import Modal from "../../components/ui/Modal.jsx";
import TextField from "../../components/ui/TextField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import ClashWarning from "../../components/appointments/ClashWarning.jsx";

const fieldClass = "min-h-11 w-full rounded-md border border-field bg-white px-3 text-sm";
const linkButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold no-underline hover:no-underline";
// After a visit the lead can move on to these statuses (not back to "New" or "Visit scheduled")
const AFTER_VISIT_OPTIONS = [{ value: "", label: "Keep the lead's status" }, ...LEAD_STATUS_OPTIONS.filter((o) => !["new", "visit_scheduled"].includes(o.value))];

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words">{children || "—"}</dd>
    </div>
  );
}

// /admin/appointments/:id and /agent/appointments/:id
// Agent: confirm, complete, add notes. Admin: also edit, reschedule and cancel (the server checks this too).
export default function AppointmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const base = isAdmin ? "/admin/appointments" : "/agent/appointments";
  const location = useLocation();
  const flash = location.state?.notice ?? "";

  const [appt, setAppt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(flash);
  const [agents, setAgents] = useState([]);
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState({ area: "", message: "" });
  const [noteText, setNoteText] = useState("");
  const [modal, setModal] = useState(""); // "complete" | "reschedule" | "cancel" | "edit"
  const [form, setForm] = useState({});
  const [clashes, setClashes] = useState([]);

  // After "Reschedule" we navigate to the new visit: React keeps this page, so show the new message
  useEffect(() => {
    setNotice(flash);
    setNoteText("");
  }, [location.key, flash]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    getAppointment(id, { signal: controller.signal })
      .then(setAppt)
      .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "notfound" : getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!isAdmin) return;
    listAgents({ status: "active", limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  const run = async (area, action, message) => {
    setBusy(area);
    setActionError({ area: "", message: "" });
    try {
      setAppt(await action());
      setNotice(message);
      return true;
    } catch (e) {
      if (isClash(e)) setClashes(clashList(e));
      setActionError({ area, message: getErrorMessage(e) });
      return false;
    } finally {
      setBusy("");
    }
  };

  const openModal = useCallback(
    (name) => {
      setActionError({ area: "", message: "" });
      setClashes([]);
      if (name === "complete") setForm({ outcomeNotes: "", leadStatus: "" });
      if (name === "cancel") setForm({ reason: "" });
      if (name === "reschedule") setForm({ date: pkDay(appt.scheduledAt), time: pkClock(appt.scheduledAt), durationMinutes: String(appt.durationMinutes), reason: "" });
      if (name === "edit") setForm({ assignedAgent: appt.assignedAgent?._id ?? "", durationMinutes: String(appt.durationMinutes), locationNote: appt.locationNote ?? "" });
      setModal(name);
    },
    [appt],
  );
  const closeModal = () => !busy && setModal("");
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setClashes([]);
  };

  const doConfirm = () => run("confirm", () => confirmAppointment(id), "Visit confirmed.");
  const doNote = async () => {
    if (await run("note", () => addAppointmentNote(id, noteText.trim()), "Note added.")) setNoteText("");
  };
  const doComplete = async () => {
    const body = { outcomeNotes: form.outcomeNotes.trim(), ...(form.leadStatus && { leadStatus: form.leadStatus }) };
    const message = form.leadStatus ? `Visit completed. Lead is now “${LEAD_STATUS_LABELS[form.leadStatus]}”.` : "Visit completed.";
    if (await run("complete", () => completeAppointment(id, body), message)) setModal("");
  };
  const doCancel = async () => {
    if (await run("cancel", () => cancelAppointment(id, form.reason.trim()), "Visit cancelled.")) setModal("");
  };
  const doEdit = async (allowClash = false) => {
    const changes = {
      durationMinutes: Number(form.durationMinutes),
      locationNote: form.locationNote.trim(),
      ...(form.assignedAgent !== appt.assignedAgent?._id && { assignedAgent: form.assignedAgent }),
      ...(allowClash && { allowClash: true }),
    };
    if (await run("edit", () => updateAppointment(id, changes), "Visit details saved.")) setModal("");
  };
  // Rescheduling makes a NEW visit; we open it, and the old one stays in history as "Rescheduled"
  const doReschedule = async (allowClash = false) => {
    setBusy("reschedule");
    setActionError({ area: "", message: "" });
    try {
      const next = await rescheduleAppointment(id, {
        scheduledAt: `${form.date}T${form.time}`,
        durationMinutes: Number(form.durationMinutes),
        ...(form.reason.trim() && { reason: form.reason.trim() }),
        ...(allowClash && { allowClash: true }),
      });
      setModal("");
      navigate(`${base}/${next._id}`, { state: { notice: `Visit moved to ${formatVisitDay(next.scheduledAt)}, ${formatTime(next.scheduledAt)}.` } });
    } catch (e) {
      if (isClash(e)) setClashes(clashList(e));
      setActionError({ area: "reschedule", message: getErrorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading visit…
      </p>
    );
  }
  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This visit doesn't exist or isn't assigned to you." : loadError}</Alert>
        <Link to={base} className="font-semibold text-primary">
          Back to appointments
        </Link>
      </div>
    );
  }

  const a = appt;
  const open = isOpen(a.status);
  const lead = a.leadId; // populated
  const leadBase = isAdmin ? "/admin/leads" : "/agent/leads";
  const canOpenLead = lead && (isAdmin || String(lead.assignedAgent) === String(user._id));
  const listing = a.propertyId;
  const canOpenListing = listing && (isAdmin || String(listing.assignedAgent) === String(user._id));
  const listingPath = listing && `/${isAdmin ? "admin" : "agent"}/${isPlotType(listing.propertyType) ? "plots" : "properties"}/${listing._id}`;
  const errorFor = (area) => (actionError.area === area ? actionError.message : "");
  const timeline = [...(a.statusHistory ?? [])].reverse();
  const notes = [...(a.notes ?? [])].reverse();
  const agentOptions = [
    ...(a.assignedAgent && !agents.some((x) => x._id === a.assignedAgent._id) ? [{ value: a.assignedAgent._id, label: a.assignedAgent.name }] : []),
    ...agents.map((x) => ({ value: x._id, label: x.name })),
  ];

  return (
    <>
      <PageHeader
        title={`Visit with ${a.customerName}`}
        subtitle={formatVisitRange(a)}
        actions={
          <Link to={base} className="inline-flex min-h-11 items-center font-semibold text-primary">
            All appointments
          </Link>
        }
      />
      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* On phones the two columns "dissolve" (contents) so Actions can sit right under the visit details */}
        <div className="flex min-w-0 flex-col gap-4 max-lg:contents">
          <FormSection title="Visit" className="max-lg:order-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={APPOINTMENT_STATUS_TONES[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
              {a.rescheduledFrom && <Badge tone="gray">Rescheduled visit</Badge>}
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Fact label="When (Pakistan time)">
                <span data-testid="visit-when">{formatVisitRange(a)}</span>
              </Fact>
              <Fact label="Agent">{a.assignedAgent?.name}</Fact>
              <Fact label="Customer">
                {a.customerName}
                <span className="block tabular-nums text-muted">{formatPhone(a.customerPhone)}</span>
              </Fact>
              <Fact label="Listing">
                {listing ? (
                  canOpenListing ? (
                    <Link to={listingPath} className="font-semibold text-primary">
                      {listing.referenceCode} · {listing.title}
                    </Link>
                  ) : (
                    `${listing.referenceCode} · ${listing.title}`
                  )
                ) : a.listingSnapshot?.referenceCode ? (
                  `${a.listingSnapshot.referenceCode} · ${a.listingSnapshot.title}`
                ) : (
                  "No listing"
                )}
              </Fact>
              <Fact label="Meeting place">{a.locationNote}</Fact>
              <Fact label="Lead">
                {lead ? (
                  canOpenLead ? (
                    <Link to={`${leadBase}/${lead._id}`} className="font-semibold text-primary">
                      Open lead · {LEAD_STATUS_LABELS[lead.status]}
                    </Link>
                  ) : (
                    LEAD_STATUS_LABELS[lead.status]
                  )
                ) : (
                  ""
                )}
              </Fact>
            </dl>
            {a.status === "cancelled" && a.cancelReason && (
              <p className="mt-4 rounded-md bg-chip-gray px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold">Cancelled:</span> {a.cancelReason}
              </p>
            )}
            {a.status === "completed" && a.outcomeNotes && (
              <p className="mt-4 whitespace-pre-line rounded-md bg-chip-blue px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold">Outcome:</span> {a.outcomeNotes}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`tel:+${a.customerPhone}`} className={`${linkButton} flex-1 border border-btn-line bg-white text-ink hover:bg-subtle sm:flex-none`}>
                Call
              </a>
              <a
                href={whatsappLink(a.customerPhone)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkButton} flex-1 bg-whatsapp text-white hover:opacity-90 sm:flex-none`}
              >
                WhatsApp
              </a>
            </div>
          </FormSection>

          <FormSection title="Notes" className="max-lg:order-3">
            <div className="flex flex-col gap-2">
              <label htmlFor="visit-note" className="sr-only">
                New note
              </label>
              <textarea
                id="visit-note"
                rows={3}
                maxLength={2000}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="e.g. Customer will bring family"
                className="w-full rounded-md border border-field bg-white px-3.5 py-3 text-[15px]"
              />
              <Alert>{errorFor("note")}</Alert>
              <Button variant="secondary" className="self-start" loading={busy === "note"} disabled={!noteText.trim() || Boolean(busy)} onClick={doNote}>
                Add note
              </Button>
            </div>
            {notes.length === 0 ? (
              <p className="mt-4 text-muted">No notes yet.</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-line-soft" data-testid="visit-notes">
                {notes.map((n) => (
                  <li key={n._id} className="py-3">
                    <p className="whitespace-pre-line break-words">{n.text}</p>
                    <p className="mt-1 text-[13px] text-muted">
                      {n.author?.name ?? "Deleted user"} · {formatDateTime(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </FormSection>
        </div>

        <div className="flex min-w-0 flex-col gap-4 max-lg:contents">
          <FormSection title="Actions" className="max-lg:order-2">
            {open ? (
              <div className="flex flex-col gap-2.5" data-testid="visit-actions">
                <Alert>{errorFor("confirm")}</Alert>
                {a.status === "pending" && (
                  <Button loading={busy === "confirm"} disabled={Boolean(busy)} onClick={doConfirm}>
                    Confirm visit
                  </Button>
                )}
                <Button variant={a.status === "pending" ? "secondary" : "primary"} disabled={Boolean(busy)} onClick={() => openModal("complete")}>
                  Mark as completed
                </Button>
                {isAdmin && (
                  <>
                    <Button variant="secondary" disabled={Boolean(busy)} onClick={() => openModal("reschedule")}>
                      Reschedule
                    </Button>
                    <Button variant="secondary" disabled={Boolean(busy)} onClick={() => openModal("edit")}>
                      Change agent or details
                    </Button>
                    <Button variant="danger" disabled={Boolean(busy)} onClick={() => openModal("cancel")}>
                      Cancel visit
                    </Button>
                  </>
                )}
                {!isAdmin && <p className="text-[13px] text-muted">To move or cancel this visit, ask an Admin.</p>}
              </div>
            ) : (
              <p className="text-muted">
                This visit is {APPOINTMENT_STATUS_LABELS[a.status].toLowerCase()}. No more changes.
                {a.rescheduledTo && (
                  <>
                    {" "}
                    <Link to={`${base}/${a.rescheduledTo._id}`} className="font-semibold text-primary">
                      Open the new visit ({formatVisitDay(a.rescheduledTo.scheduledAt)}, {formatTime(a.rescheduledTo.scheduledAt)})
                    </Link>
                  </>
                )}
              </p>
            )}
            {a.rescheduledFrom && (
              <p className="mt-3 text-[13px] text-muted">
                Moved from{" "}
                <Link to={`${base}/${a.rescheduledFrom._id}`} className="font-semibold text-primary">
                  {formatVisitDay(a.rescheduledFrom.scheduledAt)}, {formatTime(a.rescheduledFrom.scheduledAt)}
                </Link>
              </p>
            )}
          </FormSection>

          <FormSection title="History" className="max-lg:order-4">
            <ol className="flex flex-col gap-3" data-testid="visit-history">
              {timeline.map((h, i) => (
                <li key={i} className="border-l-2 border-line pl-3">
                  <p className="font-semibold">
                    {h.from ? `${APPOINTMENT_STATUS_LABELS[h.from]} → ${APPOINTMENT_STATUS_LABELS[h.to]}` : "Visit scheduled"}
                  </p>
                  {h.note && <p className="break-words text-[13px]">{h.note}</p>}
                  <p className="text-[13px] text-muted">
                    {h.by?.name ?? "Deleted user"} · {formatDateTime(h.at)}
                  </p>
                </li>
              ))}
            </ol>
          </FormSection>
        </div>
      </div>

      {/* ---------- Pop-ups ---------- */}
      <Modal open={modal === "complete"} title="Visit completed" onClose={closeModal}>
        <div className="flex flex-col gap-4">
          <TextAreaField label="What happened? (required)" rows={4} maxLength={2000} value={form.outcomeNotes ?? ""} onChange={set("outcomeNotes")} placeholder="e.g. Liked the house, wants a lower price" />
          {(isAdmin || canOpenLead) && (
            <SelectField label="Update the lead's status (optional)" options={AFTER_VISIT_OPTIONS} value={form.leadStatus ?? ""} onChange={set("leadStatus")} />
          )}
          <Alert>{errorFor("complete")}</Alert>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>
              Back
            </Button>
            <Button loading={busy === "complete"} disabled={!form.outcomeNotes?.trim()} onClick={doComplete}>
              Save as completed
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={modal === "cancel"} title="Cancel this visit?" onClose={closeModal}>
        <div className="flex flex-col gap-4">
          <TextAreaField label="Reason (required)" rows={3} maxLength={500} value={form.reason ?? ""} onChange={set("reason")} placeholder="e.g. Customer is out of town" />
          <Alert>{errorFor("cancel")}</Alert>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>
              Keep visit
            </Button>
            <Button variant="danger" loading={busy === "cancel"} disabled={!form.reason?.trim()} onClick={doCancel}>
              Cancel visit
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={modal === "reschedule"} title="Reschedule visit" onClose={closeModal}>
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="New date" type="date" min={pkDay()} value={form.date ?? ""} onChange={set("date")} />
            <TextField label="New time (Pakistan)" type="time" step={300} value={form.time ?? ""} onChange={set("time")} />
          </div>
          <SelectField label="Duration" options={DURATION_OPTIONS} value={form.durationMinutes ?? "60"} onChange={set("durationMinutes")} />
          <TextField label="Reason (optional)" maxLength={500} value={form.reason ?? ""} onChange={set("reason")} placeholder="e.g. Customer asked for Sunday" />
          <p className="text-[13px] text-muted">The old visit is kept in history as “Rescheduled”.</p>
          {clashes.length > 0 ? (
            <ClashWarning clashes={clashes} busy={busy === "reschedule"} onConfirm={() => doReschedule(true)} />
          ) : (
            <Alert>{errorFor("reschedule")}</Alert>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>
              Back
            </Button>
            <Button loading={busy === "reschedule" && clashes.length === 0} disabled={!form.date || !form.time || Boolean(busy)} onClick={() => doReschedule(false)}>
              Reschedule
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={modal === "edit"} title="Change agent or details" onClose={closeModal}>
        <div className="flex flex-col gap-4">
          <SelectField label="Agent" options={agentOptions} value={form.assignedAgent ?? ""} onChange={set("assignedAgent")} />
          <SelectField label="Duration" options={DURATION_OPTIONS} value={form.durationMinutes ?? "60"} onChange={set("durationMinutes")} />
          <TextField label="Meeting place (optional)" maxLength={300} value={form.locationNote ?? ""} onChange={set("locationNote")} placeholder="e.g. Meet at the society gate" />
          <p className="text-[13px] text-muted">To change the date or time, use Reschedule.</p>
          {clashes.length > 0 ? <ClashWarning clashes={clashes} busy={busy === "edit"} onConfirm={() => doEdit(true)} /> : <Alert>{errorFor("edit")}</Alert>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>
              Back
            </Button>
            <Button loading={busy === "edit" && clashes.length === 0} disabled={Boolean(busy)} onClick={() => doEdit(false)}>
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
