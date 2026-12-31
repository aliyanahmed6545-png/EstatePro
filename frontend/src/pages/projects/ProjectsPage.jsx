import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { listProjects } from "../../services/projectService.js";
import { getErrorMessage } from "../../services/api.js";
import { PUBLICATION_LABELS, PUBLICATION_TONES, PUBLICATION_OPTIONS } from "../../utils/property.js";
import { PROJECT_TYPE_LABELS, PROJECT_STATUS_LABELS, PROJECT_STATUS_TONES, PROJECT_STATUS_OPTIONS, unitCountText } from "../../utils/project.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ListingThumbnail from "../../components/properties/ListingThumbnail.jsx";

const filterClass = "min-h-11 min-w-0 flex-[1_1_150px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";
const PAGE_SIZE = 20;

// "Units 12 available / 40" with a small bar, so the Admin sees at a glance how much is left
function UnitBar({ counts }) {
  const total = counts?.total ?? 0;
  const pct = total ? Math.round(((counts.available ?? 0) / total) * 100) : 0;
  return (
    <div className="min-w-[130px]">
      <p className="text-[13px] tabular-nums">{unitCountText(counts)}</p>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-chip-gray" aria-hidden="true">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// /admin/projects (Admin only)
export default function ProjectsPage() {
  const flash = useLocation().state?.notice ?? "";
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ status: "", publicationStatus: "" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ projects: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Wait until the Admin stops typing (300 ms) before searching
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listProjects({ ...filters, search: query, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(setResult)
      .catch((e) => e.name !== "CanceledError" && setError(getErrorMessage(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [filters, query, page, reloadKey]);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };
  const { projects, pagination } = result;
  const filtered = query || filters.status || filters.publicationStatus;

  return (
    <>
      <PageHeader
        title="Projects & units"
        subtitle="Housing societies, plazas and apartment buildings, with their shops, flats and plots."
        actions={
          <Link
            to="/admin/projects/new"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline"
          >
            + Add project
          </Link>
        }
      />
      <Alert tone="success" className="mb-4">
        {flash}
      </Alert>

      <div className="mb-4 flex flex-wrap gap-2.5">
        <input
          type="search"
          aria-label="Search projects"
          placeholder="Search name, developer or society"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-11 w-full rounded-md border border-field bg-white px-3.5 text-sm sm:w-72"
        />
        <select aria-label="Filter by construction status" value={filters.status} onChange={setFilter("status")} className={filterClass}>
          <option value="">Any status</option>
          {PROJECT_STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select aria-label="Filter by website status" value={filters.publicationStatus} onChange={setFilter("publicationStatus")} className={filterClass}>
          <option value="">Draft, published or archived</option>
          {PUBLICATION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <section className="overflow-hidden rounded-[10px] border border-line bg-white">
        {error ? (
          <div className="flex flex-col items-start gap-3 p-6">
            <Alert>{error}</Alert>
            <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </Button>
          </div>
        ) : loading && projects.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading projects…
          </p>
        ) : projects.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">{filtered ? "No project matches" : "No projects yet"}</p>
            <p className="mt-1 text-muted">{filtered ? "Try another search or filter." : "Add your first project, then add its units."}</p>
          </div>
        ) : (
          <>
            <ul className={`divide-y divide-line-soft md:hidden ${loading ? "opacity-60" : ""}`} data-testid="project-cards">
              {projects.map((p) => (
                <li key={p._id} className="flex gap-3 p-4">
                  <ListingThumbnail property={{ images: p.projectImages }} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/projects/${p._id}`} className="block break-words font-semibold text-ink hover:text-primary">
                      {p.projectName}
                    </Link>
                    <p className="text-[13px] text-muted">
                      {PROJECT_TYPE_LABELS[p.projectType]} · {p.location.society}, {p.location.city}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone={PROJECT_STATUS_TONES[p.status]}>{PROJECT_STATUS_LABELS[p.status]}</Badge>
                      <Badge tone={PUBLICATION_TONES[p.publicationStatus]}>{PUBLICATION_LABELS[p.publicationStatus]}</Badge>
                    </div>
                    <div className="mt-2">
                      <UnitBar counts={p.unitCounts} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className={`hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
              <table className="w-full border-collapse text-[13px]">
                <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
                  <tr>
                    {["Project", "Location", "Status", "Website", "Units"].map((h) => (
                      <th key={h} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p) => (
                    <tr key={p._id} className="border-b border-line-soft last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ListingThumbnail property={{ images: p.projectImages }} />
                          <div className="min-w-0">
                            <Link to={`/admin/projects/${p._id}`} className="font-semibold text-ink hover:text-primary">
                              {p.projectName}
                            </Link>
                            <p className="text-muted">
                              {PROJECT_TYPE_LABELS[p.projectType]}
                              {p.developerDetails?.name ? ` · ${p.developerDetails.name}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {p.location.society}
                        <span className="block text-muted">{p.location.city}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge tone={PROJECT_STATUS_TONES[p.status]}>{PROJECT_STATUS_LABELS[p.status]}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge tone={PUBLICATION_TONES[p.publicationStatus]}>{PUBLICATION_LABELS[p.publicationStatus]}</Badge>
                        {p.isFeatured && <span className="ml-1.5 text-[12px] font-semibold text-brass-text">Featured</span>}
                      </td>
                      <td className="px-4 py-3">
                        <UnitBar counts={p.unitCounts} />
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
