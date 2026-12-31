import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import useAuth from "../../hooks/useAuth.js";
import useLocations from "../../hooks/useLocations.js";
import { listProperties } from "../../services/propertyService.js";
import { listUsers } from "../../services/userService.js";
import { getErrorMessage } from "../../services/api.js";
import { societiesOf, phasesOf, blocksOf } from "../../services/locationService.js";
import {
  AVAILABILITY_OPTIONS,
  AVAILABILITY_LABELS,
  AVAILABILITY_TONES,
  PUBLICATION_OPTIONS,
  PUBLICATION_LABELS,
  PUBLICATION_TONES,
  AREA_UNIT_OPTIONS,
  POSSESSION_OPTIONS,
  DEVELOPMENT_OPTIONS,
  POSSESSION_LABELS,
  DEVELOPMENT_LABELS,
  PLOT_CATEGORY_LABELS,
  formatPrice,
  formatArea,
  formatLocation,
  plotTags,
  plotAddress,
} from "../../utils/property.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ListingThumbnail from "../../components/properties/ListingThumbnail.jsx";
import ListingCard from "../../components/properties/ListingCard.jsx";
import BulkAssignBar from "../../components/agents/BulkAssignBar.jsx";
import { SelectAllHeader, SelectCell } from "../../components/agents/SelectCells.jsx";
import useSelection from "../../hooks/useSelection.js";

const PAGE_SIZE = 20;
const control = "min-h-11 w-full rounded-md border border-field bg-white px-3 text-sm text-ink";

const EMPTY = {
  search: "",
  plotCategory: "",
  city: "",
  society: "",
  phase: "",
  block: "",
  minArea: "",
  maxArea: "",
  areaUnit: "marla",
  minPrice: "",
  maxPrice: "",
  isCorner: false,
  isParkFacing: false,
  isMainRoadFacing: false,
  possession: "",
  developmentStatus: "",
  availabilityStatus: "",
  publicationStatus: "",
  assignedAgent: "",
  sort: "newest",
};

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "size_asc", label: "Size: small to large" },
  { value: "size_desc", label: "Size: large to small" },
  { value: "updated", label: "Recently updated" },
];

// The form keeps text/booleans; the API wants only the filters that are set
const toQuery = (f) => ({
  ...f,
  isCorner: f.isCorner ? "true" : "",
  isParkFacing: f.isParkFacing ? "true" : "",
  isMainRoadFacing: f.isMainRoadFacing ? "true" : "",
  areaUnit: f.minArea || f.maxArea ? f.areaUnit : "",
});

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] font-medium text-ink-soft">
      {label}
      {children}
    </label>
  );
}

function Check({ label, checked, onChange }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[14px]">
      <input type="checkbox" className="size-[18px] accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

// Admin → Plots and Agent → My plots (Module 4). Same API as properties, with kind=plot.
export default function PlotsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const basePath = isAdmin ? "/admin/plots" : "/agent/plots";
  const { locations } = useLocations();
  const flash = useLocation().state?.notice ?? "";

  const [filters, setFilters] = useState(EMPTY); // what the user is typing/choosing
  const [applied, setApplied] = useState(EMPTY); // what was last sent (400 ms after the last change)
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ properties: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [agents, setAgents] = useState([]);
  const [showFilters, setShowFilters] = useState(false); // phones only
  const [notice, setNotice] = useState(flash);
  const selection = useSelection(); // Module 5: bulk "Assign to" (Admin)

  useEffect(() => {
    if (!isAdmin) return;
    listUsers({ role: "agent", status: "active", limit: 100 })
      .then(({ users }) => setAgents(users))
      .catch(() => setAgents([]));
  }, [isAdmin]);

  // Wait until typing stops, then apply all filters at once
  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(filters);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    selection.clear(); // a new list: start with nothing ticked
    listProperties({ ...toQuery(applied), kind: "plot", page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(setResult)
      .catch((error) => {
        if (error.name !== "CanceledError") setLoadError(getErrorMessage(error));
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [applied, page, reloadKey, selection.clear]);

  const set = (key, value, clears = []) =>
    setFilters((current) => ({ ...current, [key]: value, ...Object.fromEntries(clears.map((k) => [k, ""])) }));
  const onSelect = (key, clears) => (event) => set(key, event.target.value, clears);

  const cities = locations.map((c) => c.city);
  const societyCities = filters.city ? [filters.city] : cities;
  const phases = filters.city ? phasesOf(locations, filters.city, filters.society) : [];
  const blocks = filters.city && filters.society ? blocksOf(locations, filters.city, filters.society, filters.phase) : [];

  const { properties, pagination } = result;
  // how many filters are set (sort and size unit don't count), shown on the phone "Filters" button
  const activeCount = Object.keys(EMPTY).filter((k) => k !== "sort" && k !== "areaUnit" && filters[k] !== EMPTY[k]).length;
  const hasFilters = activeCount > 0;

  return (
    <>
      <PageHeader
        title={isAdmin ? "Plots" : "My plots"}
        subtitle={isAdmin ? "Standalone residential and commercial plots" : "Plots assigned to you"}
        actions={
          isAdmin && (
            <Link
              to={`${basePath}/new`}
              className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline"
            >
              + Add plot
            </Link>
          )
        }
      />

      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>

      {/* Phones: the long filter panel is folded behind a button */}
      <button
        type="button"
        onClick={() => setShowFilters((open) => !open)}
        aria-expanded={showFilters}
        aria-controls="plot-filters"
        className="mb-3 inline-flex min-h-11 w-full cursor-pointer items-center justify-between rounded-md border border-line bg-white px-4 text-sm font-semibold text-ink md:hidden"
      >
        <span>
          Filters{activeCount > 0 && <span className="ml-1.5 rounded-full bg-primary px-2 py-0.5 text-[12px] text-white">{activeCount}</span>}
        </span>
        <span aria-hidden="true">{showFilters ? "▲" : "▼"}</span>
      </button>

      {/* Filter panel */}
      <section
        id="plot-filters"
        aria-label="Plot filters"
        className={`${showFilters ? "block" : "hidden"} mb-4 rounded-[10px] border border-line bg-white p-4 md:block`}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search">
            <input
              type="search"
              className={control}
              placeholder="Title or EP-1001"
              value={filters.search}
              onChange={(e) => set("search", e.target.value)}
            />
          </Field>
          <Field label="Category">
            <select className={control} value={filters.plotCategory} onChange={onSelect("plotCategory")}>
              <option value="">Residential and commercial</option>
              {Object.entries(PLOT_CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {cities.length > 1 && (
            <Field label="City">
              <select className={control} value={filters.city} onChange={onSelect("city", ["society", "phase", "block"])}>
                <option value="">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Society">
            <select
              className={control}
              value={filters.society}
              onChange={(e) => {
                // remember the city of the chosen society, so phases/blocks can be listed
                const city = filters.city || locations.find((c) => c.societies.some((s) => s.name === e.target.value))?.city || "";
                setFilters((f) => ({ ...f, city: e.target.value ? city : f.city, society: e.target.value, phase: "", block: "" }));
              }}
            >
              <option value="">All societies</option>
              {societyCities.map((city) => (
                <optgroup key={city} label={city}>
                  {societiesOf(locations, city).map((s) => (
                    <option key={`${city}-${s.name}`} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          {phases.length > 0 && (
            <Field label="Phase">
              <select className={control} value={filters.phase} onChange={onSelect("phase", ["block"])}>
                <option value="">All phases</option>
                {phases.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {blocks.length > 0 && (
            <Field label="Block">
              <select className={control} value={filters.block} onChange={onSelect("block")}>
                <option value="">All blocks</option>
                {blocks.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Size">
            <div className="flex gap-1.5">
              <input aria-label="Minimum size" inputMode="decimal" className={control} placeholder="Min" value={filters.minArea} onChange={(e) => set("minArea", e.target.value.replace(/[^\d.]/g, ""))} />
              <input aria-label="Maximum size" inputMode="decimal" className={control} placeholder="Max" value={filters.maxArea} onChange={(e) => set("maxArea", e.target.value.replace(/[^\d.]/g, ""))} />
              <select aria-label="Size unit" className={`${control} !w-auto`} value={filters.areaUnit} onChange={onSelect("areaUnit")}>
                {AREA_UNIT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Price (PKR)">
            <div className="flex gap-1.5">
              <input aria-label="Minimum price" inputMode="numeric" className={control} placeholder="Min" value={filters.minPrice} onChange={(e) => set("minPrice", e.target.value.replace(/\D/g, ""))} />
              <input aria-label="Maximum price" inputMode="numeric" className={control} placeholder="Max" value={filters.maxPrice} onChange={(e) => set("maxPrice", e.target.value.replace(/\D/g, ""))} />
            </div>
          </Field>
          <Field label="Possession">
            <select className={control} value={filters.possession} onChange={onSelect("possession")}>
              <option value="">Any possession</option>
              {POSSESSION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Development">
            <select className={control} value={filters.developmentStatus} onChange={onSelect("developmentStatus")}>
              <option value="">Any development</option>
              {DEVELOPMENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Availability">
            <select className={control} value={filters.availabilityStatus} onChange={onSelect("availabilityStatus")}>
              <option value="">Any availability</option>
              {AVAILABILITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          {isAdmin && (
            <>
              <Field label="Publication">
                <select className={control} value={filters.publicationStatus} onChange={onSelect("publicationStatus")}>
                  <option value="">Any publication</option>
                  {PUBLICATION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Agent">
                <select className={control} value={filters.assignedAgent} onChange={onSelect("assignedAgent")}>
                  <option value="">All agents</option>
                  <option value="unassigned">Unassigned</option>
                  {agents.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          <Field label="Sort">
            <select className={control} value={filters.sort} onChange={onSelect("sort")}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-6">
          <Check label="Corner" checked={filters.isCorner} onChange={(v) => set("isCorner", v)} />
          <Check label="Park facing" checked={filters.isParkFacing} onChange={(v) => set("isParkFacing", v)} />
          <Check label="Main road facing" checked={filters.isMainRoadFacing} onChange={(v) => set("isMainRoadFacing", v)} />
          {hasFilters && (
            <Button variant="link" className="ml-auto" onClick={() => setFilters(EMPTY)}>
              Clear filters
            </Button>
          )}
        </div>
      </section>

      {/* Table */}
      <section className="overflow-hidden rounded-[10px] border border-line bg-white">
        {loadError ? (
          <div className="flex flex-col items-start gap-3 p-6">
            <Alert>{loadError}</Alert>
            <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </Button>
          </div>
        ) : loading && properties.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading plots…
          </p>
        ) : properties.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">
              {hasFilters ? "No plots match these filters" : isAdmin ? "No plots yet" : "No plots assigned to you yet"}
            </p>
            <p className="mt-1 text-muted">
              {hasFilters
                ? "Try wider size or price ranges, or clear the filters."
                : isAdmin
                  ? "Add your first plot. It starts as a draft, so nothing is public until you publish it."
                  : "When the admin assigns a plot to you, it will appear here."}
            </p>
          </div>
        ) : (
          <>
          {/* Phones: one card per plot */}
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
                  <span className="font-medium tabular-nums text-ink-soft">{p.referenceCode}</span>
                  {plotAddress(p.plotDetails) && ` · ${plotAddress(p.plotDetails)}`}
                </p>
                <p className="text-muted">{formatLocation(p.location)}</p>
                <p className="text-ink-soft">
                  {formatArea(p.area) || "—"} · {PLOT_CATEGORY_LABELS[p.plotDetails?.plotCategory]}
                </p>
                {plotTags(p.plotDetails).length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {plotTags(p.plotDetails).map((tag) => (
                      <Badge key={tag} tone="blue">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
                <p className="mt-1 text-muted">
                  {POSSESSION_LABELS[p.plotDetails?.possession]} · {DEVELOPMENT_LABELS[p.plotDetails?.developmentStatus]}
                </p>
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
                  {["Plot", "Size", "Price", "Plot features", "Status", ...(isAdmin ? ["Agent"] : []), ""].map((h, i) => (
                    <th key={i} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                      {h || <span className="sr-only">Actions</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr key={p._id} className={`border-b border-line-soft last:border-0 ${selection.isSelected(p._id) ? "bg-chip-green/40" : ""}`}>
                    {isAdmin && <SelectCell id={p._id} label={p.referenceCode} selection={selection} />}
                    <td className="px-4 py-3">
                      <div className="flex min-w-[280px] items-center gap-3">
                        <ListingThumbnail property={p} />
                        <div className="min-w-0">
                          <Link to={`${basePath}/${p._id}`} className="font-semibold text-ink hover:text-primary">
                            {p.title}
                          </Link>
                          <p className="text-muted">
                            <span className="font-medium tabular-nums text-ink-soft">{p.referenceCode}</span>
                            {plotAddress(p.plotDetails) && ` · ${plotAddress(p.plotDetails)}`}
                          </p>
                          <p className="text-muted">{formatLocation(p.location)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium">{formatArea(p.area) || "—"}</p>
                      <p className="text-muted">{PLOT_CATEGORY_LABELS[p.plotDetails?.plotCategory]}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-primary">{formatPrice(p)}</td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-[150px] flex-wrap gap-1.5">
                        {plotTags(p.plotDetails).map((tag) => (
                          <Badge key={tag} tone="blue">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                      <p className="mt-1 text-muted">
                        {POSSESSION_LABELS[p.plotDetails?.possession]} · {DEVELOPMENT_LABELS[p.plotDetails?.developmentStatus]}
                      </p>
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
            setReloadKey((k) => k + 1);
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
