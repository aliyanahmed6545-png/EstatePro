import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { listPortfolio } from "../../services/portfolioService.js";
import { getErrorMessage } from "../../services/api.js";
import { PUBLICATION_LABELS, PUBLICATION_TONES, PUBLICATION_OPTIONS, formatArea, thumbnailUrl } from "../../utils/property.js";
import { CONSTRUCTION_SERVICE_LABELS, CONSTRUCTION_SERVICE_OPTIONS, sitePlace } from "../../utils/lead.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

const PAGE_SIZE = 20;
const filterClass = "min-h-11 min-w-0 flex-[1_1_150px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";
const cover = (item) => item.images?.find((i) => i.isCover) ?? item.images?.[0];

function Thumb({ item }) {
  const c = cover(item);
  return c ? (
    <img src={thumbnailUrl(c.url, 160)} alt="" className="h-14 w-[72px] shrink-0 rounded-md bg-photo object-cover" />
  ) : (
    <span className="flex h-14 w-[72px] shrink-0 items-center justify-center rounded-md bg-photo text-[11px] text-muted">No photo</span>
  );
}

// /admin/portfolio — completed construction work shown on the website (showcase only)
export default function PortfolioPage() {
  const flash = useLocation().state?.notice ?? "";
  const [filters, setFilters] = useState({ serviceType: "", publicationStatus: "" });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], pagination: null });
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
    listPortfolio({ ...filters, search: query, page, limit: PAGE_SIZE }, { signal: c.signal })
      .then(setResult)
      .catch((e) => e.name !== "CanceledError" && setError(getErrorMessage(e)))
      .finally(() => !c.signal.aborted && setLoading(false));
    return () => c.abort();
  }, [filters, query, page, reloadKey]);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };
  const { items, pagination } = result;
  const filtered = query || filters.serviceType || filters.publicationStatus;

  return (
    <>
      <PageHeader
        title="Construction portfolio"
        subtitle="Completed work shown on the Construction Services page. Showcase only."
        actions={
          <Link to="/admin/portfolio/new" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white no-underline hover:bg-primary-dark hover:no-underline">
            + Add work
          </Link>
        }
      />
      <Alert tone="success" className="mb-4">
        {flash}
      </Alert>
      <div className="mb-4 flex flex-wrap gap-2.5">
        <input
          type="search"
          aria-label="Search portfolio"
          placeholder="Title, builder or place"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-11 basis-full rounded-md border border-field bg-white px-3 text-sm sm:flex-[1_1_240px]"
        />
        <select aria-label="Filter by service" value={filters.serviceType} onChange={setFilter("serviceType")} className={filterClass}>
          <option value="">All services</option>
          {CONSTRUCTION_SERVICE_OPTIONS.map((o) => (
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
        ) : loading && items.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading portfolio…
          </p>
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">{filtered ? "Nothing matches these filters" : "No portfolio work yet"}</p>
            <p className="mt-1 text-muted">{filtered ? "Try other filters." : "Add a finished house or building with before and after photos."}</p>
          </div>
        ) : (
          <>
            <ul className={`divide-y divide-line-soft md:hidden ${loading ? "opacity-60" : ""}`} data-testid="portfolio-cards">
              {items.map((it) => (
                <li key={it._id}>
                  <Link to={`/admin/portfolio/${it._id}`} className="flex min-h-11 gap-3 p-4 text-[13px] text-ink no-underline hover:bg-subtle hover:no-underline">
                    <Thumb item={it} />
                    <div className="min-w-0">
                      <p className="break-words text-[15px] font-semibold">{it.title}</p>
                      <p className="text-muted">
                        {CONSTRUCTION_SERVICE_LABELS[it.serviceType]}
                        {it.completionYear ? ` · ${it.completionYear}` : ""}
                      </p>
                      <p className="break-words text-ink-soft">Built by {it.builtBy}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Badge tone={PUBLICATION_TONES[it.publicationStatus]}>{PUBLICATION_LABELS[it.publicationStatus]}</Badge>
                        {it.isFeatured && <Badge tone="purple">Featured</Badge>}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <div className={`hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
              <table className="w-full border-collapse text-[13px]">
                <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
                  <tr>
                    {["Work", "Service", "Place", "Size", "Year", "Website"].map((h) => (
                      <th key={h} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it._id} className="border-b border-line-soft last:border-0">
                      <td className="px-4 py-2.5">
                        <Link to={`/admin/portfolio/${it._id}`} className="flex min-h-11 items-center gap-3 font-semibold text-ink hover:text-primary">
                          <Thumb item={it} />
                          <span>
                            {it.title}
                            <span className="block font-normal text-muted">Built by {it.builtBy}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">{CONSTRUCTION_SERVICE_LABELS[it.serviceType]}</td>
                      <td className="px-4 py-2.5">{sitePlace(it.location) || "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{formatArea(it.plotSize) || "—"}</td>
                      <td className="px-4 py-2.5 tabular-nums">{it.completionYear ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge tone={PUBLICATION_TONES[it.publicationStatus]}>{PUBLICATION_LABELS[it.publicationStatus]}</Badge>
                        {it.isFeatured && (
                          <span className="ml-1.5">
                            <Badge tone="purple">Featured</Badge>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      {pagination && pagination.totalPages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-muted">
          <p>
            Page {pagination.page} of {pagination.totalPages}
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
