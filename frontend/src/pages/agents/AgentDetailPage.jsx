import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { getAgent, setAgentStatus, uploadAgentAvatar, removeAgentAvatar } from "../../services/agentService.js";
import { listProperties } from "../../services/propertyService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { formatDateTime } from "../../utils/format.js";
import { isPlotType, PROPERTY_TYPE_LABELS, formatLocation } from "../../utils/property.js";
import { AGENT_PUBLICATION_LABELS, AGENT_PUBLICATION_TONES, agentPublication, handOverText } from "../../utils/agent.js";
import AgentLeads from "../../components/leads/AgentLeads.jsx";
import AgentVisits from "../../components/appointments/AgentVisits.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import ListingCard from "../../components/properties/ListingCard.jsx";
import AgentAvatar from "../../components/agents/AgentAvatar.jsx";
import DeactivateAgentDialog from "../../components/agents/DeactivateAgentDialog.jsx";

const TABS = [
  { key: "profile", label: "Profile" },
  { key: "properties", label: "Listings" },
  { key: "leads", label: "Leads" },
  { key: "appointments", label: "Appointments" },
];

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-[12px] font-medium uppercase tracking-[0.05em] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-ink">{children || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

function Chips({ items }) {
  if (!items?.length) return <span className="text-muted">—</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <Badge key={t} tone="blue">
          {t}
        </Badge>
      ))}
    </span>
  );
}

// The agent's listings: cards on every screen size (2–3 per row on wide screens)
function AgentListings({ agentId }) {
  const [state, setState] = useState({ loading: true, error: "", properties: [], total: 0 });
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "" }));
    listProperties({ assignedAgent: agentId, sort: "updated", page, limit: 12 }, { signal: controller.signal })
      .then(({ properties, pagination }) => setState({ loading: false, error: "", properties, total: pagination.total, totalPages: pagination.totalPages }))
      .catch((e) => e.name !== "CanceledError" && setState((s) => ({ ...s, loading: false, error: getErrorMessage(e) })));
    return () => controller.abort();
  }, [agentId, page]);

  if (state.error) return <Alert>{state.error}</Alert>;
  if (state.loading && state.properties.length === 0) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={16} /> Loading listings…
      </p>
    );
  }
  if (state.properties.length === 0) {
    return (
      <div className="rounded-[10px] border border-line bg-white p-6 text-center">
        <p className="font-semibold">No listings assigned yet</p>
        <p className="mt-1 text-muted">
          Select listings on the <Link to="/admin/properties">Properties</Link> or <Link to="/admin/plots">Plots</Link> page and use “Assign to”.
        </p>
      </div>
    );
  }
  return (
    <>
      <p className="mb-3 text-muted">{state.total} listings, recently updated first</p>
      <ul className={`grid gap-3 md:grid-cols-2 2xl:grid-cols-3 ${state.loading ? "opacity-60" : ""}`} data-testid="agent-listings">
        {state.properties.map((p) => (
          <ListingCard
            key={p._id}
            property={p}
            basePath={isPlotType(p.propertyType) ? "/admin/plots" : "/admin/properties"}
            className="rounded-[10px] border border-line bg-white"
          >
            <p className="text-muted">
              <span className="font-medium tabular-nums text-ink-soft">{p.referenceCode}</span> · {PROPERTY_TYPE_LABELS[p.propertyType]}
            </p>
            <p className="text-muted">{formatLocation(p.location)}</p>
          </ListingCard>
        ))}
      </ul>
      {state.totalPages > 1 && (
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" disabled={page <= 1 || state.loading} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <Button variant="secondary" disabled={page >= state.totalPages || state.loading} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </>
  );
}

// Admin → Agents → one agent (Module 5)
export default function AgentDetailPage() {
  const { id } = useParams();
  const flash = useLocation().state?.notice ?? "";
  const [agent, setAgent] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(flash);
  const [tab, setTab] = useState("profile");
  const [deactivating, setDeactivating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const [activating, setActivating] = useState(false);
  const [busy, setBusy] = useState({ saving: false, error: "" });
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    getAgent(id).then(setAgent).catch((e) => setError(getErrorMessage(e)));
  }, [id]);

  const changePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    setNotice("");
    try {
      setAgent(await uploadAgentAvatar(id, file));
      setNotice("Photo updated.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const deletePhoto = async () => {
    setPhotoBusy(true);
    try {
      setAgent(await removeAgentAvatar(id));
      setNotice("Photo removed.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const activate = async () => {
    setBusy({ saving: true, error: "" });
    try {
      const { agent: a } = await setAgentStatus(id, true);
      setAgent(a);
      setActivating(false);
      setNotice(`${a.name} was activated.`);
      setBusy({ saving: false, error: "" });
    } catch (e) {
      setBusy({ saving: false, error: getErrorMessage(e) });
    }
  };

  if (error && !agent) return <Alert>{error}</Alert>;
  if (!agent) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading agent…
      </p>
    );
  }

  const profile = agent.agentProfile ?? {};
  const pub = agentPublication(agent);
  const counts = agent.listingCounts ?? { total: 0, properties: 0, plots: 0, available: 0 };

  return (
    <>
      <Link to="/admin/agents" className="mb-3 inline-flex min-h-11 items-center font-semibold text-primary">
        ← All agents
      </Link>

      <PageHeader
        title={agent.name}
        subtitle={profile.designation || "Agent"}
        actions={
          <>
            <Link
              to={`/admin/agents/${id}/edit`}
              className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline"
            >
              Edit agent
            </Link>
            {agent.isActive ? (
              <Button variant="secondary" onClick={() => setDeactivating(true)}>
                Deactivate
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setActivating(true)}>
                Activate
              </Button>
            )}
            <Button variant="danger" onClick={() => setDeleting(true)}>
              Delete
            </Button>
          </>
        }
      />

      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>
      {agent && <Alert className="mb-4">{error}</Alert>}

      {/* Summary card */}
      <section className="mb-4 flex flex-col gap-4 rounded-[10px] border border-line bg-white p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <AgentAvatar user={agent} size="lg" />
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={agent.isActive ? "green" : "brass"}>{agent.isActive ? "Active" : "Inactive"}</Badge>
              <Badge tone={AGENT_PUBLICATION_TONES[pub]}>{AGENT_PUBLICATION_LABELS[pub]}</Badge>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={changePhoto} data-testid="avatar-input" />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" loading={photoBusy} onClick={() => fileRef.current?.click()}>
                {agent.avatar?.url ? "Change photo" : "Add photo"}
              </Button>
              {agent.avatar?.url && (
                <Button variant="link" className="!text-error" disabled={photoBusy} onClick={deletePhoto}>
                  Remove
                </Button>
              )}
            </div>
          </div>
        </div>
        <dl className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4 sm:border-l sm:border-line sm:pl-5">
          {[
            ["Listings", counts.total],
            ["Properties", counts.properties],
            ["Plots", counts.plots],
            ["Available", counts.available],
          ].map(([label, value]) => (
            <div key={label} className="rounded-md bg-subtle px-3 py-2">
              <dt className="text-[12px] text-muted">{label}</dt>
              <dd className="text-xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Tabs: scroll sideways on very small phones instead of wrapping */}
      <div role="tablist" aria-label="Agent sections" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px min-h-11 shrink-0 cursor-pointer border-b-2 px-4 text-sm font-semibold ${
              tab === t.key ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.label}
            {t.key === "properties" && ` (${counts.total})`}
            {t.key === "leads" && ` (${agent.leadCounts?.total ?? 0})`}
            {t.key === "appointments" && ` (${agent.visitCounts?.open ?? 0})`}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "profile" && (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <FormSection title="Contact (private)" description="Only staff see these, unless shown on the website.">
              <dl className="grid gap-3 sm:grid-cols-2">
                <Fact label="Email">{agent.email}</Fact>
                <Fact label="Phone">{formatPhone(agent.phone)}</Fact>
                <Fact label="WhatsApp">{formatPhone(profile.whatsappNumber)}</Fact>
                <Fact label="Last login">{agent.lastLoginAt ? formatDateTime(agent.lastLoginAt) : "Never"}</Fact>
                <Fact label="On website">
                  {[profile.showPhone && "phone", profile.showEmail && "email"].filter(Boolean).join(" and ") || "Neither phone nor email"}
                </Fact>
                <Fact label="Agent since">{formatDateTime(agent.createdAt)}</Fact>
              </dl>
            </FormSection>
            <FormSection title="Public profile">
              <dl className="flex flex-col gap-3">
                <Fact label="About">{profile.bio && <span className="whitespace-pre-line">{profile.bio}</span>}</Fact>
                <Fact label="Specialties">
                  <Chips items={profile.specialties} />
                </Fact>
                <Fact label="Areas covered">
                  <Chips items={profile.areasCovered} />
                </Fact>
                <Fact label="Website address">{profile.slug && <span className="break-all">/agents/{profile.slug}</span>}</Fact>
              </dl>
            </FormSection>
          </div>
        )}
        {tab === "properties" && <AgentListings agentId={id} />}
        {tab === "leads" && <AgentLeads agentId={id} />}
        {tab === "appointments" && <AgentVisits agentId={id} />}
      </div>

      <DeactivateAgentDialog
        agent={deactivating ? agent : null}
        onClose={() => setDeactivating(false)}
        onDone={({ agent: a, moved, movedLeads, movedVisits }) => {
          setDeactivating(false);
          setAgent(a);
          setNotice(`${a.name} was deactivated.${handOverText(moved, movedLeads, movedVisits)}`);
        }}
      />
      <DeactivateAgentDialog
        mode="delete"
        agent={deleting ? agent : null}
        onClose={() => setDeleting(false)}
        onDone={({ agent: a, moved, movedLeads, movedVisits }) =>
          navigate("/admin/agents", {
            state: { notice: `${a.name} was deleted.${handOverText(moved, movedLeads, movedVisits)}` },
          })
        }
      />
      <ConfirmDialog
        open={activating}
        title="Activate agent?"
        message={`${agent.name} will be able to log in again.`}
        confirmLabel="Activate"
        loading={busy.saving}
        error={busy.error}
        onConfirm={activate}
        onClose={() => !busy.saving && setActivating(false)}
      />
    </>
  );
}
