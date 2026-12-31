import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import { getLead, getLeadHistory, setLeadStatus, assignLead, addLeadNote, deleteLead } from "../../services/leadService.js";
import { listAgents } from "../../services/agentService.js";
import { listLeadAppointments } from "../../services/appointmentService.js";
import VisitList from "../../components/appointments/VisitList.jsx";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { formatDateTime } from "../../utils/format.js";
import { unitName } from "../../utils/project.js";
import { PROPERTY_TYPE_LABELS, PURPOSE_LABELS, formatArea, formatPkrDigits, isPlotType, thumbnailUrl } from "../../utils/property.js";
import {
  LEAD_STATUS_LABELS,
  LEAD_STATUS_TONES,
  LEAD_STATUS_OPTIONS,
  INQUIRY_TYPE_LABELS,
  SOURCE_LABELS,
  CONSTRUCTION_SERVICE_LABELS,
  sitePlace,
  inquirySummary,
  receivedText,
  formatDay,
  whatsappLink,
} from "../../utils/lead.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import FormSection from "../../components/properties/FormSection.jsx";

const fieldClass = "min-h-11 w-full rounded-md border border-field bg-white px-3 text-sm";
const linkButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold no-underline hover:no-underline";

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words">{children || "—"}</dd>
    </div>
  );
}

// /admin/leads/:id and /agent/leads/:id
export default function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const base = isAdmin ? "/admin/leads" : "/agent/leads";
  const flash = useLocation().state?.notice ?? "";

  const [lead, setLead] = useState(null);
  const [history, setHistory] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(flash);
  const [agents, setAgents] = useState([]);

  const [status, setStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [agentChoice, setAgentChoice] = useState("");
  const [noteText, setNoteText] = useState("");
  const [busy, setBusy] = useState(""); // "status" | "assign" | "note"
  const [actionError, setActionError] = useState({ area: "", message: "" });
  const [deleting, setDeleting] = useState(false);
  const [deleteState, setDeleteState] = useState({ saving: false, error: "" });

  const showLead = useCallback((l) => {
    setLead(l);
    setStatus(l.status);
    setAgentChoice(l.assignedAgent?._id ?? "");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      getLead(id, { signal: controller.signal }),
      getLeadHistory(id, { signal: controller.signal }),
      listLeadAppointments(id, { signal: controller.signal }),
    ])
      .then(([l, h, v]) => {
        showLead(l);
        setHistory(h);
        setVisits(v);
      })
      .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "notfound" : getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id, showLead]);

  useEffect(() => {
    if (!isAdmin) return;
    listAgents({ status: "active", limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  // One helper for every action: busy flag, error in the right card, success message
  const run = async (area, action, message) => {
    setBusy(area);
    setActionError({ area: "", message: "" });
    try {
      showLead(await action());
      setNotice(message);
      return true;
    } catch (e) {
      setActionError({ area, message: getErrorMessage(e) });
      return false;
    } finally {
      setBusy("");
    }
  };

  const saveStatus = async () => {
    const ok = await run("status", () => setLeadStatus(id, status, statusNote.trim()), `Status changed to “${LEAD_STATUS_LABELS[status]}”.`);
    if (ok) setStatusNote("");
  };
  const saveAgent = () => {
    const agent = agents.find((a) => a._id === agentChoice);
    run("assign", () => assignLead(id, agentChoice || null), agent ? `Assigned to ${agent.name}.` : "The lead is now unassigned.");
  };
  const saveNote = async () => {
    const ok = await run("note", () => addLeadNote(id, noteText.trim()), "Note added.");
    if (ok) setNoteText("");
  };
  const confirmDelete = async () => {
    setDeleteState({ saving: true, error: "" });
    try {
      await deleteLead(id);
      navigate(base, { replace: true, state: { notice: `Lead from ${lead.customerName} was deleted.` } });
    } catch (e) {
      setDeleteState({ saving: false, error: getErrorMessage(e) });
    }
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading lead…
      </p>
    );
  }
  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This lead doesn't exist or isn't assigned to you." : loadError}</Alert>
        <Link to={base} className="font-semibold text-primary">
          Back to leads
        </Link>
      </div>
    );
  }

  const l = lead;
  const req = l.inquiryType === "property_listing_request" ? l.listingRequestDetails : null;
  const build = l.inquiryType === "construction_service" ? l.constructionDetails : null; // Module 10
  const listing = l.propertyId; // populated, or null
  const listingPath = listing && `/${isAdmin ? "admin" : "agent"}/${isPlotType(listing.propertyType) ? "plots" : "properties"}/${listing._id}`;
  // An Agent can open the listing only if it is assigned to them (the server would answer 404)
  const canOpenListing = listing && (isAdmin || String(listing.assignedAgent) === String(user._id));
  // Module 9: a unit lead links to the unit page; a project lead links to the project (Admin only)
  const unit = l.projectUnitId && typeof l.projectUnitId === "object" ? l.projectUnitId : null;
  const project = l.projectId && typeof l.projectId === "object" ? l.projectId : null;
  const canOpenUnit = unit && (isAdmin || String(unit.assignedAgent) === String(user._id));
  const unitText = unit && `${unit.referenceCode} · ${unitName(unit)}${project ? ` · ${project.projectName}` : ""}`;
  const errorFor = (area) => (actionError.area === area ? actionError.message : "");
  const timeline = [...(l.statusHistory ?? [])].reverse();
  const notes = [...(l.notes ?? [])].reverse();

  return (
    <>
      <PageHeader
        title={l.customerName}
        subtitle={`${INQUIRY_TYPE_LABELS[l.inquiryType]} · ${SOURCE_LABELS[l.source]} · received ${formatDateTime(l.createdAt)}`}
        actions={
          <>
            <Link to={base} className="inline-flex min-h-11 items-center font-semibold text-primary">
              All leads
            </Link>
            {isAdmin && (
              <Link to={`/admin/appointments/new?leadId=${id}`} className={`${linkButton} bg-primary text-white hover:bg-primary-dark`}>
                Schedule visit
              </Link>
            )}
            <Link to={`${base}/${id}/edit`} className={`${linkButton} border border-btn-line bg-white text-ink hover:bg-subtle`}>
              Edit details
            </Link>
            {isAdmin && (
              <Button variant="danger" onClick={() => setDeleting(true)}>
                Delete
              </Button>
            )}
          </>
        }
      />

      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------- Main column ---------- */}
        <div className="flex min-w-0 flex-col gap-4">
          <FormSection title="Customer">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={LEAD_STATUS_TONES[l.status]}>{LEAD_STATUS_LABELS[l.status]}</Badge>
              {l.isRepeat && <Badge tone="gray">Repeat customer</Badge>}
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Fact label="Phone">
                <span className="tabular-nums">{formatPhone(l.phoneNormalized)}</span>
              </Fact>
              <Fact label="Email">{l.email}</Fact>
              <Fact label="Preferred visit">{formatDay(l.preferredVisitDate)}</Fact>
              <Fact label="Agent">{l.assignedAgent?.name ?? <span className="font-semibold text-brass-text">Unassigned</span>}</Fact>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`tel:+${l.phoneNormalized}`} className={`${linkButton} flex-1 border border-btn-line bg-white text-ink hover:bg-subtle sm:flex-none`}>
                Call
              </a>
              <a
                href={whatsappLink(l.phoneNormalized)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkButton} flex-1 bg-whatsapp text-white hover:opacity-90 sm:flex-none`}
              >
                WhatsApp
              </a>
            </div>
          </FormSection>

          <FormSection title="Inquiry">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Fact label="About">
                {listing ? (
                  canOpenListing ? (
                    <Link to={listingPath} className="font-semibold text-primary">
                      {listing.referenceCode} · {listing.title}
                    </Link>
                  ) : (
                    `${listing.referenceCode} · ${listing.title}`
                  )
                ) : unit ? (
                  canOpenUnit ? (
                    <Link to={`/${isAdmin ? "admin" : "agent"}/units/${unit._id}`} className="font-semibold text-primary">
                      {unitText}
                    </Link>
                  ) : (
                    unitText
                  )
                ) : !unit && project && isAdmin ? (
                  <Link to={`/admin/projects/${project._id}`} className="font-semibold text-primary">
                    {inquirySummary(l)}
                  </Link>
                ) : (
                  inquirySummary(l)
                )}
              </Fact>
              <Fact label="Received">{formatDateTime(l.createdAt)}</Fact>
            </dl>
            <div className="mt-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">Message</p>
              <p className="mt-0.5 whitespace-pre-line break-words">{l.message || "—"}</p>
            </div>
            {l.source === "website" && <p className="mt-3 text-[13px] text-muted">{l.consentGiven ? "The customer agreed to be contacted." : ""}</p>}
          </FormSection>

          {req && (
            <FormSection title="Property they want to list" description="From the website's “Sell or rent your property” form">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Fact label="Type">
                  {PROPERTY_TYPE_LABELS[req.propertyType]} · {PURPOSE_LABELS[req.purpose]}
                </Fact>
                <Fact label="Size">{formatArea(req.size)}</Fact>
                <Fact label="Location">{[req.location?.society, req.location?.block && `Block ${req.location.block}`, req.location?.city].filter(Boolean).join(", ")}</Fact>
                <Fact label="Expected price">{req.expectedPrice ? `PKR ${formatPkrDigits(req.expectedPrice)}` : ""}</Fact>
              </dl>
              {req.description && <p className="mt-4 whitespace-pre-line break-words">{req.description}</p>}
              {req.images?.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label="Owner's photos">
                  {req.images.map((img) => (
                    <li key={img.url}>
                      <a href={img.url} target="_blank" rel="noopener noreferrer">
                        <img src={thumbnailUrl(img.url, 240)} alt="Photo from the owner" className="h-[90px] w-[120px] rounded-md bg-photo object-cover" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 border-t border-line-soft pt-4">
                {l.createdListingId ? (
                  <p>
                    Listing created:{" "}
                    <Link
                      to={`/admin/${isPlotType(l.createdListingId.propertyType) ? "plots" : "properties"}/${l.createdListingId._id}`}
                      className="font-semibold text-primary"
                    >
                      {l.createdListingId.referenceCode} · {l.createdListingId.title}
                    </Link>
                  </p>
                ) : isAdmin ? (
                  <>
                    <Link
                      to={`/admin/${isPlotType(req.propertyType) ? "plots" : "properties"}/new?fromLead=${l._id}`}
                      className={`${linkButton} w-full bg-primary text-white hover:bg-primary-dark sm:w-auto`}
                    >
                      Create listing from this request
                    </Link>
                    <p className="mt-2 text-[13px] text-muted">Opens the listing form filled in with these details. Visit the property first.</p>
                  </>
                ) : (
                  <p className="text-[13px] text-muted">After your visit, an Admin creates the listing from this request.</p>
                )}
              </div>
            </FormSection>
          )}

          {build && (
            <FormSection title="What they want built" description="From the website's Construction Services form" >
              <dl className="grid gap-4 sm:grid-cols-2" data-testid="construction-details">
                <Fact label="Service">{CONSTRUCTION_SERVICE_LABELS[build.requestedService]}</Fact>
                <Fact label="Plot size">{formatArea(build.plotSize)}</Fact>
                <Fact label="Site">{sitePlace(build.siteLocation)}</Fact>
                <Fact label="Address">{build.siteLocation?.address}</Fact>
                <Fact label="Budget">{build.estimatedBudget ? `PKR ${formatPkrDigits(build.estimatedBudget)}` : ""}</Fact>
                <Fact label="Wants to start">{build.desiredStartDate ? formatDay(build.desiredStartDate) : ""}</Fact>
              </dl>
              {build.description && <p className="mt-4 whitespace-pre-line break-words">{build.description}</p>}
              {build.images?.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label="Customer's photos">
                  {build.images.map((img) => (
                    <li key={img.url}>
                      <a href={img.url} target="_blank" rel="noopener noreferrer">
                        <img src={thumbnailUrl(img.url, 240)} alt="Photo from the customer" className="h-[90px] w-[120px] rounded-md bg-photo object-cover" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 border-t border-line-soft pt-4 text-[13px] text-muted">
                Consultation request only: call the customer, visit the site and give a quote. Construction work itself is not tracked in EstatePro.
              </p>
            </FormSection>
          )}

          <FormSection title="Visits" description="Property visits with this customer">
            {visits.length === 0 ? (
              <p className="text-muted">{isAdmin ? "No visits yet. Use “Schedule visit” above." : "No visits yet. An Admin schedules visits."}</p>
            ) : (
              <VisitList appointments={visits} base={isAdmin ? "/admin/appointments" : "/agent/appointments"} show="listing" testId="lead-visits" />
            )}
          </FormSection>

          <FormSection title="Notes" description="Calls, visits and anything the next person should know">
            <div className="flex flex-col gap-2">
              <label htmlFor="new-note" className="sr-only">
                New note
              </label>
              <textarea
                id="new-note"
                rows={3}
                maxLength={2000}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="e.g. Called at 4 pm, will visit on Saturday"
                className="w-full rounded-md border border-field bg-white px-3.5 py-3 text-[15px]"
              />
              <Alert>{errorFor("note")}</Alert>
              <Button variant="secondary" className="self-start" loading={busy === "note"} disabled={!noteText.trim() || Boolean(busy)} onClick={saveNote}>
                Add note
              </Button>
            </div>
            {notes.length === 0 ? (
              <p className="mt-4 text-muted">No notes yet.</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-line-soft" data-testid="lead-notes">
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

        {/* ---------- Side column ---------- */}
        <div className="flex min-w-0 flex-col gap-4">
          <FormSection title="Status">
            <div className="flex flex-col gap-2.5">
              <label htmlFor="lead-status" className="sr-only">
                Status
              </label>
              <select id="lead-status" value={status} onChange={(e) => setStatus(e.target.value)} className={fieldClass}>
                {LEAD_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {status !== l.status && (
                <>
                  <label htmlFor="status-note" className="sr-only">
                    Reason (optional)
                  </label>
                  <input
                    id="status-note"
                    value={statusNote}
                    maxLength={2000}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Reason (optional), saved as a note"
                    className={fieldClass}
                  />
                </>
              )}
              <Alert>{errorFor("status")}</Alert>
              <Button loading={busy === "status"} disabled={status === l.status || Boolean(busy)} onClick={saveStatus}>
                Update status
              </Button>
            </div>
          </FormSection>

          {isAdmin && (
            <FormSection title="Agent">
              <div className="flex flex-col gap-2.5">
                <label htmlFor="lead-agent" className="sr-only">
                  Agent
                </label>
                <select id="lead-agent" value={agentChoice} onChange={(e) => setAgentChoice(e.target.value)} className={fieldClass}>
                  <option value="">Unassigned</option>
                  {l.assignedAgent && !agents.some((a) => a._id === l.assignedAgent._id) && (
                    <option value={l.assignedAgent._id}>{l.assignedAgent.name}</option>
                  )}
                  {agents.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <Alert>{errorFor("assign")}</Alert>
                <Button variant="secondary" loading={busy === "assign"} disabled={agentChoice === (l.assignedAgent?._id ?? "") || Boolean(busy)} onClick={saveAgent}>
                  Save agent
                </Button>
              </div>
            </FormSection>
          )}

          <FormSection title="Timeline">
            <ol className="flex flex-col gap-3" data-testid="lead-timeline">
              {timeline.map((h, i) => (
                <li key={i} className="border-l-2 border-line pl-3">
                  <p className="font-semibold">
                    {h.from ? (
                      <>
                        {LEAD_STATUS_LABELS[h.from]} → {LEAD_STATUS_LABELS[h.to]}
                      </>
                    ) : (
                      "Lead received"
                    )}
                  </p>
                  <p className="text-[13px] text-muted">
                    {h.by?.name ?? (h.from ? "Deleted user" : l.source === "website" ? "Website form" : (l.createdBy?.name ?? "Staff"))} · {formatDateTime(h.at)}
                  </p>
                </li>
              ))}
            </ol>
          </FormSection>

          <FormSection title="Earlier inquiries" description="Same phone number">
            {history.length === 0 ? (
              <p className="text-muted">{isAdmin ? "This is the customer's first inquiry." : "No other inquiries from this number that you can see."}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line-soft" data-testid="lead-history">
                {history.map((h) => (
                  <li key={h._id} className="py-2.5">
                    <Link to={`${base}/${h._id}`} className="font-semibold text-primary">
                      {inquirySummary(h)}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                      <Badge tone={LEAD_STATUS_TONES[h.status]}>{LEAD_STATUS_LABELS[h.status]}</Badge>
                      {receivedText(h.createdAt)} · {SOURCE_LABELS[h.source]}
                      {h.assignedAgent ? ` · ${h.assignedAgent.name}` : ""}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </FormSection>
        </div>
      </div>

      <ConfirmDialog
        open={deleting}
        title="Delete this lead?"
        message={`The lead from ${l.customerName}, its notes and photos will be deleted for good. Use this for spam or test entries; for real customers, set the status to “Lost” or “Not interested” instead.`}
        confirmLabel="Delete permanently"
        danger
        loading={deleteState.saving}
        error={deleteState.error}
        onConfirm={confirmDelete}
        onClose={() => !deleteState.saving && setDeleting(false)}
      />
    </>
  );
}
