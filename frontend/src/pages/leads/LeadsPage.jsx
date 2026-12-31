import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import { listLeads } from "../../services/leadService.js";
import { listAgents } from "../../services/agentService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { formatPkrDigits } from "../../utils/property.js";
import {
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_TONES,
  INQUIRY_TYPE_OPTIONS,
  SOURCE_LABELS,
  SOURCE_OPTIONS,
  CONSTRUCTION_SERVICE_LABELS,
  CONSTRUCTION_SERVICE_OPTIONS,
  sitePlace,
  inquirySummary,
  receivedText,
} from "../../utils/lead.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

const PAGE_SIZE = 20;
const EMPTY = { search: "", status: "", inquiryType: "", requestedService: "", source: "", assignedAgent: "", from: "", to: "" };
const filterClass = "min-h-11 min-w-0 flex-[1_1_150px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";
const linkButton =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-semibold text-primary no-underline hover:bg-subtle hover:no-underline";

// "Unassigned" stands out (brass text, as in the dashboard design) so the Admin sees who still needs an agent
function AgentCell({ lead }) {
  return lead.assignedAgent ? (
    <span>{lead.assignedAgent.name}</span>
  ) : (
    <span className="font-semibold text-brass-text">Unassigned</span>
  );
}

function RequestPlace({ lead }) {
  const loc = lead.listingRequestDetails?.location;
  return <>{[loc?.society, loc?.block && `Block ${loc.block}`, loc?.city].filter(Boolean).join(", ") || "—"}</>;
}

// Module 10: what the customer wants built, and where
const constructionCells = (lead) => {
  const d = lead.constructionDetails ?? {};
  return {
    service: CONSTRUCTION_SERVICE_LABELS[d.requestedService] ?? "—",
    site: sitePlace(d.siteLocation) || "—",
    budget: d.estimatedBudget ? `PKR ${formatPkrDigits(d.estimatedBudget)}` : "—",
  };
};

// /admin/leads (all leads) · /admin/leads/requests (mode="requests") · /admin/leads/construction (mode="construction")
// · /agent/leads (My leads). Construction inquiries are ordinary leads (inquiryType construction_service),
// so the same page, filters, status chips and detail page serve them.
export default function LeadsPage({ mode = "all" }) {
  const isRequests = mode === "requests";
  const isConstruction = mode === "construction";
  const special = isRequests || isConstruction;
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const base = isAdmin ? "/admin/leads" : "/agent/leads";
  const flash = useLocation().state?.notice ?? "";

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ leads: [], statusCounts: {}, pagination: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [agents, setAgents] = useState([]);

  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => ({ ...f, search: searchInput.trim() }));
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!isAdmin) return;
    listAgents({ limit: 100 })
      .then(({ agents: list }) => setAgents(list))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    const params = { ...filters, page, limit: PAGE_SIZE };
    if (isRequests) params.inquiryType = "property_listing_request";
    if (isConstruction) params.inquiryType = "construction_service";
    listLeads(params, { signal: controller.signal })
      .then(setResult)
      .catch((e) => e.name !== "CanceledError" && setLoadError(getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [filters, page, reloadKey, isRequests, isConstruction]);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };
  const hasFilters = Boolean(searchInput || filters.inquiryType || filters.requestedService || filters.source || filters.assignedAgent || filters.from || filters.to);
  const clear = () => {
    setSearchInput("");
    setFilters((f) => ({ ...EMPTY, status: f.status }));
    setPage(1);
  };

  const { leads, statusCounts, pagination } = result;
  const allCount = Object.values(statusCounts ?? {}).reduce((a, b) => a + b, 0);
  const title = isRequests ? "Listing requests" : isConstruction ? "Construction inquiries" : isAdmin ? "Leads" : "My leads";
  const subtitle = isRequests
    ? "Owners who want you to sell or rent their property. Visit, then create the listing."
    : isConstruction
      ? "Customers who want a house built, designed or renovated. Consultation requests only."
      : isAdmin
      ? "Every inquiry from the website, WhatsApp, phone and walk-ins"
      : "Inquiries assigned to you";

  const statusTab = (value, label, count) => {
    const active = filters.status === value;
    return (
      <button
        key={value || "all"}
        type="button"
        aria-pressed={active}
        onClick={() => {
          setFilters((f) => ({ ...f, status: value }));
          setPage(1);
        }}
        className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold ${
          active ? "border-primary bg-primary text-white" : "border-line bg-white text-ink-soft hover:bg-subtle"
        }`}
      >
        {label}
        <span className={`tabular-nums ${active ? "text-white/80" : "text-muted"}`}>{count ?? 0}</span>
      </button>
    );
  };

  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          !special && (
            <Link
              to={`${base}/new`}
              className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline"
            >
              + Record lead
            </Link>
          )
        }
      />

      <Alert tone="success" className="mb-4">
        {flash}
      </Alert>

      {/* Status chips with counts (one aggregation on the server) */}
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by status">
        {statusTab("", "All", allCount)}
        {LEAD_STATUSES.map((s) => statusTab(s, LEAD_STATUS_LABELS[s], statusCounts?.[s]))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2.5">
        <input
          type="search"
          aria-label="Search leads"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={special ? "Search name or phone" : "Search name, phone or EP code"}
          className="min-h-11 basis-full rounded-md border border-field bg-white px-3 text-sm sm:flex-[1_1_240px]"
        />
        {isConstruction && (
          <select aria-label="Filter by service" value={filters.requestedService} onChange={setFilter("requestedService")} className={filterClass}>
            <option value="">All services</option>
            {CONSTRUCTION_SERVICE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        {!special && (
          <select aria-label="Filter by inquiry type" value={filters.inquiryType} onChange={setFilter("inquiryType")} className={filterClass}>
            <option value="">All inquiry types</option>
            {INQUIRY_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        <select aria-label="Filter by source" value={filters.source} onChange={setFilter("source")} className={filterClass}>
          <option value="">All sources</option>
          {SOURCE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {isAdmin && (
          <select aria-label="Filter by agent" value={filters.assignedAgent} onChange={setFilter("assignedAgent")} className={filterClass}>
            <option value="">All agents</option>
            <option value="unassigned">Unassigned</option>
            {agents.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
                {a.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        )}
        <div className="flex min-w-0 flex-[1_1_100%] items-center gap-2 sm:flex-none">
          <label className="sr-only" htmlFor="lead-from">
            From date
          </label>
          <input id="lead-from" type="date" value={filters.from} max={filters.to || undefined} onChange={setFilter("from")} className={`${filterClass} sm:w-40`} />
          <span className="text-muted" aria-hidden="true">
            –
          </span>
          <label className="sr-only" htmlFor="lead-to">
            To date
          </label>
          <input id="lead-to" type="date" value={filters.to} min={filters.from || undefined} onChange={setFilter("to")} className={`${filterClass} sm:w-40`} />
        </div>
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
        ) : loading && leads.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading {isRequests ? "requests" : isConstruction ? "inquiries" : "leads"}…
          </p>
        ) : leads.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">
              {hasFilters || filters.status ? "Nothing matches these filters" : isRequests ? "No listing requests yet" : isConstruction ? "No construction inquiries yet" : "No leads yet"}
            </p>
            <p className="mt-1 text-muted">
              {hasFilters || filters.status
                ? "Try a different search or clear the filters."
                : isRequests
                  ? 'They arrive from the website\'s "Sell or rent your property" form.'
                  : isConstruction
                    ? "They arrive from the website's Construction Services form."
                    : "Website inquiries appear here automatically. Record WhatsApp, phone and walk-in inquiries with “Record lead”."}
            </p>
          </div>
        ) : (
          <>
            {/* Phones: cards */}
            <ul className={`divide-y divide-line-soft md:hidden ${loading ? "opacity-60" : ""}`} data-testid="lead-cards">
              {leads.map((l) => (
                <li key={l._id} className={`p-4 text-[13px] ${!l.assignedAgent ? "border-l-4 border-l-brass" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`${base}/${l._id}`} className="break-words text-[15px] font-semibold text-ink hover:text-primary">
                        {l.customerName}
                      </Link>
                      <p className="tabular-nums text-muted">{formatPhone(l.phoneNormalized)}</p>
                    </div>
                    <span className="shrink-0 text-muted">{receivedText(l.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 break-words text-ink">{inquirySummary(l)}</p>
                  {isRequests && (
                    <p className="text-ink-soft">
                      <RequestPlace lead={l} />
                      {l.listingRequestDetails?.expectedPrice ? ` · PKR ${formatPkrDigits(l.listingRequestDetails.expectedPrice)}` : ""}
                    </p>
                  )}
                  {isConstruction && (
                    <p className="break-words text-ink-soft">
                      {constructionCells(l).site} · Budget {constructionCells(l).budget}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge tone={LEAD_STATUS_TONES[l.status]}>{LEAD_STATUS_LABELS[l.status]}</Badge>
                    {l.isRepeat && <Badge tone="gray">Repeat customer</Badge>}
                    <span className="text-ink-soft">
                      {SOURCE_LABELS[l.source]}
                      {isAdmin && (
                        <>
                          {" · "}
                          <AgentCell lead={l} />
                        </>
                      )}
                    </span>
                  </div>
                  <Link to={`${base}/${l._id}`} className={`${linkButton} mt-3 w-full`}>
                    Open
                  </Link>
                </li>
              ))}
            </ul>

            {/* Tablets and computers: table (columns from the dashboard design) */}
            <div className={`relative hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
              <table className="w-full border-collapse text-[13px]">
                <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
                  <tr>
                    {(isRequests
                      ? ["Owner", "Property", "Location", "Expected price", isAdmin && "Agent", "Status", "Received", ""]
                      : isConstruction
                        ? ["Customer", "Service", "Site", "Budget", isAdmin && "Agent", "Status", "Received", ""]
                        : ["Customer", "Inquiry", "Source", isAdmin && "Agent", "Status", "Received", ""]
                    )
                      .filter((h) => h !== false)
                      .map((h, i) => (
                        <th key={i} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                          {h || <span className="sr-only">Actions</span>}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l._id} className={`border-b border-line-soft last:border-0 ${!l.assignedAgent && isAdmin ? "bg-chip-brass/30" : ""}`}>
                      <td className="px-4 py-3">
                        <Link to={`${base}/${l._id}`} className="font-semibold text-ink hover:text-primary">
                          {l.customerName}
                        </Link>
                        {l.isRepeat && (
                          <span className="ml-1.5">
                            <Badge tone="gray">Repeat</Badge>
                          </span>
                        )}
                        <p className="tabular-nums text-muted">{formatPhone(l.phoneNormalized)}</p>
                      </td>
                      <td className="max-w-[260px] px-4 py-3">{isConstruction ? constructionCells(l).service : inquirySummary(l)}</td>
                      {isConstruction ? (
                        <>
                          <td className="px-4 py-3 text-ink-soft">{constructionCells(l).site}</td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums">{constructionCells(l).budget}</td>
                        </>
                      ) : isRequests ? (
                        <>
                          <td className="px-4 py-3 text-ink-soft">
                            <RequestPlace lead={l} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                            {l.listingRequestDetails?.expectedPrice ? `PKR ${formatPkrDigits(l.listingRequestDetails.expectedPrice)}` : "—"}
                          </td>
                        </>
                      ) : (
                        <td className="whitespace-nowrap px-4 py-3">{SOURCE_LABELS[l.source]}</td>
                      )}
                      {isAdmin && (
                        <td className="whitespace-nowrap px-4 py-3">
                          <AgentCell lead={l} />
                        </td>
                      )}
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge tone={LEAD_STATUS_TONES[l.status]}>{LEAD_STATUS_LABELS[l.status]}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{receivedText(l.createdAt)}</td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        <Link to={`${base}/${l._id}`} className="inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                          Open
                        </Link>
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
    </>
  );
}
