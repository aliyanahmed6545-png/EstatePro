import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { listAgents, setAgentStatus } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { AGENT_PUBLICATION_LABELS, AGENT_PUBLICATION_TONES, AGENT_PUBLICATION_OPTIONS, agentPublication, listingCountText, handOverText } from "../../utils/agent.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import AgentAvatar from "../../components/agents/AgentAvatar.jsx";
import DeactivateAgentDialog from "../../components/agents/DeactivateAgentDialog.jsx";

const PAGE_SIZE = 20;
const filterClass = "min-h-11 min-w-0 flex-[1_1_150px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";
const linkButton =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-semibold text-primary no-underline hover:bg-subtle hover:no-underline";

function StatusBadges({ agent }) {
  const pub = agentPublication(agent);
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge tone={agent.isActive ? "green" : "brass"}>{agent.isActive ? "Active" : "Inactive"}</Badge>
      <Badge tone={AGENT_PUBLICATION_TONES[pub]}>{AGENT_PUBLICATION_LABELS[pub]}</Badge>
    </div>
  );
}

// Admin → Agents (Module 5): agents are users with role "agent"
export default function AgentsPage() {
  const flash = useLocation().state?.notice ?? "";
  const [searchInput, setSearchInput] = useState("");
  const [areaInput, setAreaInput] = useState("");
  const [filters, setFilters] = useState({ search: "", area: "", status: "", publicationStatus: "" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ agents: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState(flash);

  const [deactivating, setDeactivating] = useState(null);
  const [activating, setActivating] = useState(null);
  const [activateState, setActivateState] = useState({ saving: false, error: "" });

  // typing: wait 300 ms after the last key before searching
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => ({ ...f, search: searchInput.trim(), area: areaInput.trim() }));
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, areaInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    listAgents({ ...filters, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(setResult)
      .catch((e) => e.name !== "CanceledError" && setLoadError(getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [filters, page, reloadKey]);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };
  const hasFilters = Boolean(searchInput || areaInput || filters.status || filters.publicationStatus);
  const clear = () => {
    setSearchInput("");
    setAreaInput("");
    setFilters({ search: "", area: "", status: "", publicationStatus: "" });
    setPage(1);
  };

  const confirmActivate = async () => {
    setActivateState({ saving: true, error: "" });
    try {
      const { agent } = await setAgentStatus(activating._id, true);
      setNotice(`${agent.name} was activated.`);
      setActivating(null);
      setReloadKey((k) => k + 1);
      setActivateState({ saving: false, error: "" });
    } catch (e) {
      setActivateState({ saving: false, error: getErrorMessage(e) });
    }
  };

  const statusButton = (agent, className = "") =>
    agent.isActive ? (
      <Button variant="secondary" className={`!text-error ${className}`} onClick={() => setDeactivating(agent)}>
        Deactivate
      </Button>
    ) : (
      <Button variant="secondary" className={className} onClick={() => setActivating(agent)}>
        Activate
      </Button>
    );

  const { agents, pagination } = result;

  return (
    <>
      <PageHeader
        title="Agents"
        subtitle="Your agents, their public profiles and the listings they handle"
        actions={
          <Link to="/admin/agents/new" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline">
            + Add agent
          </Link>
        }
      />

      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2.5">
        <input
          type="search"
          aria-label="Search agents"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search name, email or phone"
          className="min-h-11 basis-full rounded-md border border-field bg-white px-3 text-sm sm:flex-[1_1_240px]"
        />
        <input
          type="search"
          aria-label="Filter by area"
          value={areaInput}
          onChange={(e) => setAreaInput(e.target.value)}
          placeholder="Area, e.g. Faisal Hills"
          className={`${filterClass} px-3 sm:w-48`}
        />
        <select aria-label="Filter by status" value={filters.status} onChange={setFilter("status")} className={filterClass}>
          <option value="">Active and inactive</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </select>
        <select aria-label="Filter by website profile" value={filters.publicationStatus} onChange={setFilter("publicationStatus")} className={filterClass}>
          <option value="">Any website status</option>
          {AGENT_PUBLICATION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <Button variant="link" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>

      <section className="overflow-hidden rounded-[10px] border border-line bg-white">
        {loadError ? (
          <div className="flex flex-col items-start gap-3 p-6">
            <Alert>{loadError}</Alert>
            <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </Button>
          </div>
        ) : loading && agents.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading agents…
          </p>
        ) : agents.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">{hasFilters ? "No agents match these filters" : "No agents yet"}</p>
            <p className="mt-1 text-muted">{hasFilters ? "Try a different search or clear the filters." : "Add your first agent, then assign listings to them."}</p>
          </div>
        ) : (
          <>
            {/* Phones: cards */}
            <ul className={`divide-y divide-line-soft md:hidden ${loading ? "opacity-60" : ""}`} data-testid="agent-cards">
              {agents.map((a) => (
                <li key={a._id} className="p-4 text-[13px]">
                  <div className="flex gap-3">
                    <AgentAvatar user={a} size="md" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/admin/agents/${a._id}`} className="block break-words text-[15px] font-semibold text-ink hover:text-primary">
                        {a.name}
                      </Link>
                      {a.agentProfile?.designation && <p className="text-ink-soft">{a.agentProfile.designation}</p>}
                      <p className="break-all text-muted">{a.email}</p>
                      {a.phone && <p className="tabular-nums text-muted">{formatPhone(a.phone)}</p>}
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <StatusBadges agent={a} />
                  </div>
                  <p className="mt-2 text-ink-soft">
                    <span className="font-semibold text-ink">{listingCountText(a.listingCounts)}</span>
                    {a.agentProfile?.areasCovered?.length > 0 && ` · ${a.agentProfile.areasCovered.join(", ")}`}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Link to={`/admin/agents/${a._id}`} className={`${linkButton} flex-1`}>
                      View
                    </Link>
                    <Link to={`/admin/agents/${a._id}/edit`} className={`${linkButton} flex-1`}>
                      Edit
                    </Link>
                    {statusButton(a, "flex-1")}
                  </div>
                </li>
              ))}
            </ul>

            {/* Tablets and computers: table */}
            <div className={`relative hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
              <table className="w-full border-collapse text-[13px]">
                <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
                  <tr>
                    {["Agent", "Contact", "Areas", "Listings", "Status", ""].map((h, i) => (
                      <th key={i} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                        {h || <span className="sr-only">Actions</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {agents.map((a) => (
                    <tr key={a._id} className="border-b border-line-soft last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex min-w-[200px] items-center gap-3">
                          <AgentAvatar user={a} />
                          <div className="min-w-0">
                            <Link to={`/admin/agents/${a._id}`} className="font-semibold text-ink hover:text-primary">
                              {a.name}
                            </Link>
                            <p className="text-muted">{a.agentProfile?.designation || "Agent"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="tabular-nums">{formatPhone(a.phone) || "—"}</p>
                        <p className="text-muted">{a.email}</p>
                      </td>
                      <td className="max-w-[220px] px-4 py-3 text-ink-soft">{a.agentProfile?.areasCovered?.join(", ") || "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-semibold">{a.listingCounts?.total ?? 0}</p>
                        <p className="text-muted">
                          {a.listingCounts?.properties ?? 0} properties · {a.listingCounts?.plots ?? 0} plots
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadges agent={a} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        <Link to={`/admin/agents/${a._id}`} className="inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                          View
                        </Link>
                        <Link to={`/admin/agents/${a._id}/edit`} className="ml-2 inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                          Edit
                        </Link>
                        <Button variant="link" className={`ml-1 ${a.isActive ? "!text-error" : ""}`} onClick={() => (a.isActive ? setDeactivating(a) : setActivating(a))}>
                          {a.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {pagination && pagination.total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-muted">
          <p>
            Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="secondary" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      <DeactivateAgentDialog
        agent={deactivating}
        onClose={() => setDeactivating(null)}
        onDone={({ agent, moved, movedLeads, movedVisits }) => {
          setDeactivating(null);
          setNotice(`${agent.name} was deactivated.${handOverText(moved, movedLeads, movedVisits)}`);
          setReloadKey((k) => k + 1);
        }}
      />
      <ConfirmDialog
        open={Boolean(activating)}
        title="Activate agent?"
        message={`${activating?.name} will be able to log in again. A published profile shows on the website again.`}
        confirmLabel="Activate"
        loading={activateState.saving}
        error={activateState.error}
        onConfirm={confirmActivate}
        onClose={() => !activateState.saving && setActivating(null)}
      />
    </>
  );
}
