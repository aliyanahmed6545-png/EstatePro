import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import useLocations from "../../hooks/useLocations.js";
import { listProperties } from "../../services/propertyService.js";
import { listUsers } from "../../services/userService.js";
import { getErrorMessage } from "../../services/api.js";
import { societiesOf } from "../../services/locationService.js";
import { formatDateTime } from "../../utils/format.js";
import {
  PROPERTY_TYPE_OPTIONS,
  PURPOSE_OPTIONS,
  AVAILABILITY_OPTIONS,
  PUBLICATION_OPTIONS,
  PROPERTY_TYPE_LABELS,
  PURPOSE_LABELS,
  AVAILABILITY_LABELS,
  AVAILABILITY_TONES,
  PUBLICATION_LABELS,
  PUBLICATION_TONES,
  formatPrice,
  formatLocation,
} from "../../utils/property.js";
import ListingThumbnail from "../../components/properties/ListingThumbnail.jsx";
import ListingCard from "../../components/properties/ListingCard.jsx";
import BulkAssignBar from "../../components/agents/BulkAssignBar.jsx";
import { SelectAllHeader, SelectCell } from "../../components/agents/SelectCells.jsx";
import useSelection from "../../hooks/useSelection.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

const PAGE_SIZE = 20;
// flex-[1_1_150px]: on phones two filters share a row and fill it; on wide screens they sit in one line
const filterClass = "min-h-11 min-w-0 flex-[1_1_150px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "updated", label: "Recently updated" },
  { value: "oldest", label: "Oldest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

const EMPTY_FILTERS = {
  propertyType: "",
  purpose: "",
  city: "",
  society: "",
  availabilityStatus: "",
  publicationStatus: "",
  assignedAgent: "",
  sort: "newest",
};

// Admin → Properties (all) and Agent → My properties (assigned only; the backend limits it)
export default function PropertiesPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const basePath = isAdmin ? "/admin/properties" : "/agent/properties";
  const { locations } = useLocations();
  const flash = useLocation().state?.notice ?? "";

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const [result, setResult] = useState({ properties: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [agents, setAgents] = useState([]);
  const [notice, setNotice] = useState(flash);
  const selection = useSelection(); // Module 5: bulk "Assign to" (Admin)

  // Agent filter (Admin only): active agents
  useEffect(() => {
    if (!isAdmin) return;
    listUsers({ role: "agent", status: "active", limit: 50 })
      .then(({ users }) => setAgents(users))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    selection.clear(); // a new list: start with nothing ticked

    // kind=building: plots have their own page (Module 4)
    listProperties({ ...filters, kind: "building", search, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(setResult)
      .catch((error) => {
        if (error.name !== "CanceledError") setLoadError(getErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [filters, search, page, reloadKey, selection.clear]);

  const setFilter = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setSearchInput("");
    setPage(1);
  };

  const { properties, pagination } = result;
  const hasFilters = Boolean(search) || Object.entries(filters).some(([key, value]) => key !== "sort" && value);

  return (
    <>
      <PageHeader
        title={isAdmin ? "Properties" : "My properties"}
        subtitle={isAdmin ? "Houses, apartments, shops and offices listed by the agency" : "Properties assigned to you"}
        actions={
          isAdmin && (
            <Link
              to={`${basePath}/new`}
              className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline"
            >
              + Add property
            </Link>
          )
        }
      />

      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2.5">
        <label className="flex min-h-11 basis-full items-center sm:flex-[1_1_240px] gap-2 rounded-md border border-field bg-white px-3 text-muted">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="sr-only">Search properties</span>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search title or reference (EP-1001)"
            className="w-full border-0 bg-transparent text-ink outline-none"
          />
        </label>
        <select aria-label="Filter by type" value={filters.propertyType} onChange={setFilter("propertyType")} className={filterClass}>
          <option value="">All types</option>
          {PROPERTY_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select aria-label="Filter by purpose" value={filters.purpose} onChange={setFilter("purpose")} className={filterClass}>
          <option value="">Sale and rent</option>
          {PURPOSE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {locations.length > 1 && (
          <select
            aria-label="Filter by city"
            value={filters.city}
            onChange={(event) => {
              // a new city clears the society (it belongs to the old city)
              setFilters((current) => ({ ...current, city: event.target.value, society: "" }));
              setPage(1);
            }}
            className={filterClass}
          >
            <option value="">All cities</option>
            {locations.map((c) => (
              <option key={c.city} value={c.city}>
                {c.city}
              </option>
            ))}
          </select>
        )}
        <select aria-label="Filter by society" value={filters.society} onChange={setFilter("society")} className={filterClass}>
          <option value="">All societies</option>
          {(filters.city ? [filters.city] : locations.map((c) => c.city)).map((city) => (
            <optgroup key={city} label={city}>
              {societiesOf(locations, city).map((s) => (
                <option key={`${city}-${s.name}`} value={s.name}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select
          aria-label="Filter by availability"
          value={filters.availabilityStatus}
          onChange={setFilter("availabilityStatus")}
          className={filterClass}
        >
          <option value="">Any availability</option>
          {AVAILABILITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {isAdmin && (
          <>
            <select
              aria-label="Filter by publication"
              value={filters.publicationStatus}
              onChange={setFilter("publicationStatus")}
              className={filterClass}
            >
              <option value="">Any publication</option>
              {PUBLICATION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select aria-label="Filter by agent" value={filters.assignedAgent} onChange={setFilter("assignedAgent")} className={filterClass}>
              <option value="">All agents</option>
              <option value="unassigned">Unassigned</option>
              {agents.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name}
                </option>
              ))}
            </select>
          </>
        )}
        <select aria-label="Sort" value={filters.sort} onChange={setFilter("sort")} className={filterClass}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <Button variant="link" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {/* Table */}
      <section className="overflow-hidden rounded-[10px] border border-line bg-white">
        {loadError ? (
          <div className="flex flex-col items-start gap-3 p-6">
            <Alert>{loadError}</Alert>
            <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </Button>
          </div>
        ) : loading && properties.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading properties…
          </p>
        ) : properties.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">
              {hasFilters ? "No properties match these filters" : isAdmin ? "No properties yet" : "No properties assigned to you yet"}
            </p>
            <p className="mt-1 text-muted">
              {hasFilters
                ? "Try a different search or clear the filters."
                : isAdmin
                  ? "Add your first property. It starts as a draft, so nothing is public until you publish it."
                  : "When the admin assigns a property to you, it will appear here."}
            </p>
          </div>
        ) : (
          <>
          {/* Phones: one card per property */}
          <ul className={`divide-y divide-line-soft md:hidden ${loading ? "opacity-60" : ""}`} aria-busy={loading} data-testid="listing-cards">
            {properties.map((p) => (
              <ListingCard
                key={p._id}
                property={p}
                basePath={basePath}
                showAgent={isAdmin}
                selection={isAdmin ? { selected: selection.isSelected(p._id), onToggle: selection.toggle } : null}
              >
                <p className="text-muted">
                  <span className="font-medium tabular-nums text-ink-soft">{p.referenceCode}</span> · {PROPERTY_TYPE_LABELS[p.propertyType]} ·{" "}
                  {PURPOSE_LABELS[p.purpose]}
                </p>
                <p className="text-muted">{formatLocation(p.location)}</p>
              </ListingCard>
            ))}
          </ul>

          {/* Tablets and computers: table */}
          {/* relative: keeps the hidden "Actions" label inside this scroll box (else the page gets wider on tablets) */}
          <div className={`relative hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            <table className="w-full border-collapse text-[13px]">
              <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
                <tr>
                  {isAdmin && <SelectAllHeader pageIds={properties.map((p) => p._id)} selection={selection} />}
                  {["Property", "Price", "Status", ...(isAdmin ? ["Agent"] : []), "Updated", ""].map((heading, i) => (
                    <th key={i} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                      {heading || <span className="sr-only">Actions</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr key={p._id} className={`border-b border-line-soft last:border-0 ${selection.isSelected(p._id) ? "bg-chip-green/40" : ""}`}>
                    {isAdmin && <SelectCell id={p._id} label={p.referenceCode} selection={selection} />}
                    <td className="px-4 py-3">
                      <div className="flex min-w-[260px] items-center gap-3">
                        <ListingThumbnail property={p} />
                        <div className="min-w-0">
                          <Link to={`${basePath}/${p._id}`} className="font-semibold text-ink hover:text-primary">
                            {p.title}
                          </Link>
                          <p className="text-muted">
                            <span className="font-medium tabular-nums text-ink-soft">{p.referenceCode}</span> ·{" "}
                            {PROPERTY_TYPE_LABELS[p.propertyType]} · {formatLocation(p.location)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-semibold tabular-nums text-primary">{formatPrice(p)}</p>
                      <p className="text-muted">{PURPOSE_LABELS[p.purpose]}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={AVAILABILITY_TONES[p.availabilityStatus]}>{AVAILABILITY_LABELS[p.availabilityStatus]}</Badge>
                        <Badge tone={PUBLICATION_TONES[p.publicationStatus]}>{PUBLICATION_LABELS[p.publicationStatus]}</Badge>
                        {p.isFeatured && <Badge tone="purple">Featured</Badge>}
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="whitespace-nowrap px-4 py-3">
                        {p.assignedAgent?.name ?? <span className="font-semibold text-brass-text">Unassigned</span>}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatDateTime(p.updatedAt)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      <Link to={`${basePath}/${p._id}`} className="inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                        View
                      </Link>
                      <Link to={`${basePath}/${p._id}/edit`} className="ml-2 inline-flex min-h-11 items-center px-1 font-semibold text-primary">
                        Edit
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

      {isAdmin && (
        <BulkAssignBar
          selectedIds={selection.ids}
          onClear={selection.clear}
          onDone={(message) => {
            setNotice(message);
            setReloadKey((k) => k + 1); // reload: shows the new agent names and clears the ticks
          }}
        />
      )}

      {pagination && pagination.total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-muted">
          <p>
            Showing {(pagination.page - 1) * pagination.limit + 1}–
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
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
