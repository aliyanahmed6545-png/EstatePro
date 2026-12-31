import { useEffect, useState } from "react";
import { listUnits } from "../../services/projectService.js";
import { getErrorMessage } from "../../services/api.js";
import { AVAILABILITY_OPTIONS } from "../../utils/property.js";
import { UNIT_TYPE_OPTIONS } from "../../utils/project.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import UnitsTable from "../../components/projects/UnitsTable.jsx";

const PAGE_SIZE = 50;
const filterClass = "min-h-11 min-w-0 flex-[1_1_140px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";

// /agent/units — project units assigned to the logged-in agent (the server limits the list)
export default function MyUnitsPage() {
  const [filters, setFilters] = useState({ availabilityStatus: "", unitType: "" });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ units: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError("");
    listUnits({ ...filters, search: query, page, limit: PAGE_SIZE }, { signal: c.signal })
      .then(setResult)
      .catch((e) => e.name !== "CanceledError" && setError(getErrorMessage(e)))
      .finally(() => !c.signal.aborted && setLoading(false));
    return () => c.abort();
  }, [filters, query, page, reloadKey]);

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };
  const { units, pagination } = result;
  const filtered = query || filters.availabilityStatus || filters.unitType;

  return (
    <>
      <PageHeader title="My project units" subtitle="Shops, flats and plots in projects that are assigned to you." />
      <div className="mb-3 flex flex-wrap gap-2.5">
        <input
          type="search"
          aria-label="Search units"
          placeholder="Unit number or EP code"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-11 w-full rounded-md border border-field bg-white px-3.5 text-sm sm:w-56"
        />
        <select aria-label="Filter by availability" value={filters.availabilityStatus} onChange={(e) => setFilter("availabilityStatus", e.target.value)} className={filterClass}>
          <option value="">Any availability</option>
          {AVAILABILITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select aria-label="Filter by unit type" value={filters.unitType} onChange={(e) => setFilter("unitType", e.target.value)} className={filterClass}>
          <option value="">All types</option>
          {UNIT_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-[10px] border border-line bg-white">
        {error ? (
          <div className="flex flex-col items-start gap-3 p-6">
            <Alert>{error}</Alert>
            <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </Button>
          </div>
        ) : loading && units.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading units…
          </p>
        ) : units.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">{filtered ? "No unit matches" : "No units assigned to you yet"}</p>
            <p className="mt-1 text-muted">{filtered ? "Try other filters." : "When the admin assigns you a project unit, it appears here."}</p>
          </div>
        ) : (
          <UnitsTable units={units} base="/agent/units" showProject showAgent={false} dimmed={loading} />
        )}
      </div>
      {pagination && pagination.totalPages > 1 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-muted">
          <p>
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((x) => x - 1)}>
              Previous
            </Button>
            <Button variant="secondary" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((x) => x + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
