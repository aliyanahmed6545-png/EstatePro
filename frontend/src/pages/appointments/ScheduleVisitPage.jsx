import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { getLead } from "../../services/leadService.js";
import { listAgents } from "../../services/agentService.js";
import { createAppointment, isClash, clashList } from "../../services/appointmentService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { LEAD_STATUS_LABELS } from "../../utils/lead.js";
import { DURATION_OPTIONS, formatVisitDay, formatTime, pkDay, addDays } from "../../utils/appointment.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import TextField from "../../components/ui/TextField.jsx";
import SelectField from "../../components/ui/SelectField.jsx";
import TextAreaField from "../../components/ui/TextAreaField.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import ListingPicker from "../../components/leads/ListingPicker.jsx";
import ClashWarning from "../../components/appointments/ClashWarning.jsx";

const CLOSED_LEAD = ["converted", "not_interested", "lost"];

// /admin/appointments/new?leadId=... — Admin schedules a property visit for a lead.
// Date and time are typed in Pakistan time and sent as "YYYY-MM-DDTHH:mm"; the server adds +05:00 and stores UTC.
export default function ScheduleVisitPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const leadId = params.get("leadId") ?? "";

  const [lead, setLead] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [agents, setAgents] = useState([]);
  const [listing, setListing] = useState(null);
  const [form, setForm] = useState({ date: addDays(pkDay(), 1), time: "11:00", durationMinutes: "60", assignedAgent: "", locationNote: "", note: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [clashes, setClashes] = useState([]);

  useEffect(() => {
    if (!leadId) return;
    const controller = new AbortController();
    getLead(leadId, { signal: controller.signal })
      .then((l) => {
        setLead(l);
        setListing(l.propertyId ?? null);
        setForm((f) => ({ ...f, assignedAgent: l.assignedAgent?._id ?? "" }));
      })
      .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "This lead doesn't exist." : getErrorMessage(e)));
    return () => controller.abort();
  }, [leadId]);

  useEffect(() => {
    listAgents({ status: "active", limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
  }, []);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: "" }));
    setClashes([]);
    setSaveError("");
  };

  const save = async (allowClash = false) => {
    const found = {};
    if (!form.date) found.date = "Choose a date";
    if (!form.time) found.time = "Choose a time";
    if (!found.date && !found.time && new Date(`${form.date}T${form.time}:00+05:00`) <= new Date()) found.time = "This time has already passed";
    if (!form.assignedAgent) found.assignedAgent = "Choose the agent who will show the property";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setSaveError("");
    try {
      const { appointment, leadStatusChanged } = await createAppointment({
        leadId,
        propertyId: listing?._id ?? null,
        assignedAgent: form.assignedAgent,
        scheduledAt: `${form.date}T${form.time}`,
        durationMinutes: Number(form.durationMinutes),
        ...(form.locationNote.trim() && { locationNote: form.locationNote.trim() }),
        ...(form.note.trim() && { note: form.note.trim() }),
        ...(allowClash && { allowClash: true }),
      });
      const when = `${formatVisitDay(appointment.scheduledAt)}, ${formatTime(appointment.scheduledAt)}`;
      navigate(`/admin/appointments/${appointment._id}`, {
        state: { notice: `Visit scheduled for ${when}.${leadStatusChanged ? " The lead is now “Visit scheduled”." : ""}` },
      });
    } catch (e) {
      if (isClash(e)) setClashes(clashList(e));
      else setSaveError(getErrorMessage(e));
      setSaving(false);
    }
  };

  if (!leadId) {
    return (
      <>
        <PageHeader title="Schedule a visit" />
        <Alert tone="info">Visits are scheduled from a lead. Open a lead and press “Schedule visit”.</Alert>
        <Link to="/admin/leads" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary">
          Go to leads
        </Link>
      </>
    );
  }
  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError}</Alert>
        <Link to="/admin/leads" className="font-semibold text-primary">
          Back to leads
        </Link>
      </div>
    );
  }
  if (!lead) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading lead…
      </p>
    );
  }

  const agentOptions = [
    { value: "", label: "Choose an agent" },
    ...(lead.assignedAgent && !agents.some((a) => a._id === lead.assignedAgent._id) ? [{ value: lead.assignedAgent._id, label: lead.assignedAgent.name }] : []),
    ...agents.map((a) => ({ value: a._id, label: a._id === lead.assignedAgent?._id ? `${a.name} (lead's agent)` : a.name })),
  ];

  return (
    <>
      <PageHeader
        title="Schedule a visit"
        subtitle={`For ${lead.customerName} · ${formatPhone(lead.phoneNormalized)}`}
        actions={
          <Link to={`/admin/leads/${lead._id}`} className="inline-flex min-h-11 items-center font-semibold text-primary">
            Back to lead
          </Link>
        }
      />
      {CLOSED_LEAD.includes(lead.status) && (
        <Alert tone="info" className="mb-4">
          This lead is “{LEAD_STATUS_LABELS[lead.status]}”. You can still schedule a visit if the customer is interested again.
        </Alert>
      )}

      <form
        className="flex max-w-2xl flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
      >
        <FormSection title="When" description="Pakistan time">
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Date" type="date" min={pkDay()} value={form.date} onChange={set("date")} error={errors.date} />
            <TextField label="Time" type="time" step={300} value={form.time} onChange={set("time")} error={errors.time} />
            <SelectField label="Duration" options={DURATION_OPTIONS} value={form.durationMinutes} onChange={set("durationMinutes")} />
          </div>
        </FormSection>

        <FormSection title="Where and who">
          <div className="flex flex-col gap-4">
            <ListingPicker value={listing} onChange={setListing} hint="The property or plot to show. Leave empty if not decided yet." />
            <SelectField label="Agent" options={agentOptions} value={form.assignedAgent} onChange={set("assignedAgent")} error={errors.assignedAgent} />
            <TextField label="Meeting place (optional)" maxLength={300} value={form.locationNote} onChange={set("locationNote")} placeholder="e.g. Meet at the society main gate" />
            <TextAreaField label="Note (optional)" rows={3} maxLength={2000} value={form.note} onChange={set("note")} placeholder="e.g. Customer will come with family" />
          </div>
        </FormSection>

        {clashes.length > 0 && <ClashWarning clashes={clashes} busy={saving} onConfirm={() => save(true)} />}
        <Alert>{saveError}</Alert>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link
            to={`/admin/leads/${lead._id}`}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-btn-line bg-white px-4 text-sm font-semibold text-ink no-underline hover:bg-subtle hover:no-underline"
          >
            Cancel
          </Link>
          <Button type="submit" loading={saving && clashes.length === 0} disabled={saving}>
            Schedule visit
          </Button>
        </div>
      </form>
    </>
  );
}
