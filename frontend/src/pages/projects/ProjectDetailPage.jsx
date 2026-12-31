import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { getProject, updateProjectPublication, deleteProject, listProjectUnits } from "../../services/projectService.js";
import { getErrorMessage } from "../../services/api.js";
import { AVAILABILITY_LABELS, PUBLICATION_LABELS, PUBLICATION_TONES, PUBLICATION_OPTIONS, thumbnailUrl } from "../../utils/property.js";
import {
  PROJECT_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_TONES,
  UNIT_TYPE_OPTIONS,
  FLOOR_OPTIONS,
  formatStartingPrice,
  formatMonth,
  unitCountText,
} from "../../utils/project.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import FormSection from "../../components/properties/FormSection.jsx";
import UnitsTable from "../../components/projects/UnitsTable.jsx";
import BulkAddUnitsModal from "../../components/projects/BulkAddUnitsModal.jsx";

const linkButton = "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold no-underline hover:no-underline";
const filterClass = "min-h-11 min-w-0 flex-[1_1_140px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";
const AVAILABILITY_KEYS = ["available", "reserved", "sold", "rented", "unavailable"];
const PAGE_SIZE = 50;

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words">{children || "—"}</dd>
    </div>
  );
}

// /admin/projects/:id — the project, then its units (one project → many units)
export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [project, setProject] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice ?? "");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(""); // "archive" | "delete"

  const [filters, setFilters] = useState({ availabilityStatus: "", unitType: "", floor: "", publicationStatus: "" });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [units, setUnits] = useState({ units: [], availabilityCounts: {}, pagination: null, loading: true, error: "" });
  const [unitsKey, setUnitsKey] = useState(0);
  const [bulkOpen, setBulkOpen] = useState(false);

  const loadProject = useCallback(
    (signal) =>
      getProject(id, { signal })
        .then(setProject)
        .catch((e) => e.name !== "CanceledError" && setLoadError(e.response?.status === 404 ? "notfound" : getErrorMessage(e))),
    [id]
  );
  useEffect(() => {
    const c = new AbortController();
    loadProject(c.signal);
    return () => c.abort();
  }, [loadProject]);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const c = new AbortController();
    setUnits((s) => ({ ...s, loading: true, error: "" }));
    listProjectUnits(id, { ...filters, search: query, page, limit: PAGE_SIZE }, { signal: c.signal })
      .then((r) => setUnits({ ...r, loading: false, error: "" }))
      .catch((e) => e.name !== "CanceledError" && setUnits((s) => ({ ...s, loading: false, error: getErrorMessage(e) })));
    return () => c.abort();
  }, [id, filters, query, page, unitsKey]);

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const changePublication = async (publicationStatus, message) => {
    setBusy(publicationStatus);
    setActionError("");
    try {
      const { project: p, archivedUnits } = await updateProjectPublication(id, { publicationStatus });
      setProject(p);
      setNotice(publicationStatus === "archived" ? `Project archived. ${archivedUnits} unit${archivedUnits === 1 ? " was" : "s were"} archived too.` : message);
      setConfirm("");
      setUnitsKey((k) => k + 1);
    } catch (e) {
      const reasons = e.response?.data?.details?.map((d) => d.message).join("; ");
      setActionError(reasons ? `${getErrorMessage(e)}: ${reasons}.` : getErrorMessage(e));
      setConfirm("");
    } finally {
      setBusy("");
    }
  };
  const toggleFeatured = async () => {
    setBusy("featured");
    setActionError("");
    try {
      const { project: p } = await updateProjectPublication(id, { isFeatured: !project.isFeatured });
      setProject(p);
      setNotice(p.isFeatured ? "Shown as featured on the homepage." : "No longer featured.");
    } catch (e) {
      setActionError(getErrorMessage(e));
    } finally {
      setBusy("");
    }
  };
  const remove = async () => {
    setBusy("delete");
    try {
      const r = await deleteProject(id);
      navigate("/admin/projects", { replace: true, state: { notice: `${r.message}${r.deletedUnits ? ` with its ${r.deletedUnits} unit(s)` : ""}.` } });
    } catch (e) {
      setActionError(getErrorMessage(e));
      setConfirm("");
      setBusy("");
    }
  };

  if (loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{loadError === "notfound" ? "This project doesn't exist." : loadError}</Alert>
        <Link to="/admin/projects" className="font-semibold text-primary">
          Back to projects
        </Link>
      </div>
    );
  }
  if (!project) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner size={18} /> Loading project…
      </p>
    );
  }

  const p = project;
  const archived = p.publicationStatus === "archived";
  const counts = units.availabilityCounts ?? {};
  const allCount = AVAILABILITY_KEYS.reduce((sum, k) => sum + (counts[k] ?? 0), 0);
  const filtered = query || filters.unitType || filters.floor !== "" || filters.publicationStatus;

  return (
    <>
      <PageHeader
        title={p.projectName}
        subtitle={`${PROJECT_TYPE_LABELS[p.projectType]} · ${[p.location.phase, p.location.society, p.location.city].filter(Boolean).join(", ")}`}
        actions={
          <>
            <Link to="/admin/projects" className="inline-flex min-h-11 items-center font-semibold text-primary">
              All projects
            </Link>
            <Link to={`/admin/projects/${id}/edit`} className={`${linkButton} border border-btn-line bg-white text-ink hover:bg-subtle`}>
              Edit project
            </Link>
          </>
        }
      />
      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>
      <Alert className="mb-4">{actionError}</Alert>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <FormSection title="Project">
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge tone={PROJECT_STATUS_TONES[p.status]}>{PROJECT_STATUS_LABELS[p.status]}</Badge>
            <Badge tone={PUBLICATION_TONES[p.publicationStatus]}>{PUBLICATION_LABELS[p.publicationStatus]}</Badge>
            {p.isFeatured && <Badge tone="brass">Featured</Badge>}
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Fact label="Developer">{p.developerDetails?.name}</Fact>
            <Fact label="Price">{formatStartingPrice(p)}</Fact>
            <Fact label="Installments">{p.installmentAvailable ? p.installmentNote || "Available" : "No"}</Fact>
            <Fact label="Completion">
              {p.actualCompletionDate ? `Completed ${formatMonth(p.actualCompletionDate)}` : p.expectedCompletionDate ? `Expected ${formatMonth(p.expectedCompletionDate)}` : ""}
            </Fact>
            <Fact label="Floors">{p.numberOfFloors}</Fact>
            <Fact label="Units added">
              <span data-testid="unit-count-text">{unitCountText(p.unitCounts)}</span>
              {p.totalUnits ? <span className="block text-muted">{p.totalUnits} planned</span> : null}
            </Fact>
          </dl>
          {p.amenities?.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Amenities">
              {p.amenities.map((a) => (
                <li key={a} className="rounded-full bg-subtle px-3 py-1 text-[13px]">
                  {a}
                </li>
              ))}
            </ul>
          )}
          {p.projectImages?.length > 0 && (
            <ul className="mt-4 flex gap-2 overflow-x-auto" aria-label="Photos">
              {p.projectImages.map((img) => (
                <li key={img._id} className="shrink-0">
                  <img src={thumbnailUrl(img.url, 240)} alt="" className="h-[72px] w-24 rounded-md bg-photo object-cover" />
                </li>
              ))}
            </ul>
          )}
        </FormSection>

        <FormSection title="Website">
          <div className="flex flex-col gap-2.5">
            {p.publicationStatus !== "published" && !archived && (
              <Button loading={busy === "published"} disabled={Boolean(busy)} onClick={() => changePublication("published", "Project published on the website. Now publish the units customers should see.")}>
                Publish project
              </Button>
            )}
            {p.publicationStatus === "published" && (
              <>
                <Button variant="secondary" loading={busy === "draft"} disabled={Boolean(busy)} onClick={() => changePublication("draft", "Project taken off the website (draft). Its units are hidden too.")}>
                  Unpublish (draft)
                </Button>
                <Button variant="secondary" loading={busy === "featured"} disabled={Boolean(busy)} onClick={toggleFeatured}>
                  {p.isFeatured ? "Remove from featured" : "Feature on homepage"}
                </Button>
              </>
            )}
            {archived ? (
              <Button variant="secondary" loading={busy === "draft"} disabled={Boolean(busy)} onClick={() => changePublication("draft", "Project moved back to draft. Its units stay archived until you change them.")}>
                Restore as draft
              </Button>
            ) : (
              <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("archive")}>
                Archive project
              </Button>
            )}
            {!p.publishedAt && (
              <Button variant="danger" disabled={Boolean(busy)} onClick={() => setConfirm("delete")}>
                Delete project
              </Button>
            )}
            <p className="text-[13px] text-muted">
              {p.publishedAt ? "This project has been on the website, so it can only be archived." : "Never published: it can still be deleted."}
            </p>
          </div>
        </FormSection>
      </div>

      {/* ---------- Units ---------- */}
      <section className="mt-6" aria-labelledby="units-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="units-heading" className="text-xl font-bold">
            Units
          </h2>
          {!archived && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setBulkOpen(true)}>
                Add many units
              </Button>
              <Link to={`/admin/projects/${id}/units/new`} className={`${linkButton} bg-primary text-white hover:bg-primary-dark`}>
                + Add unit
              </Link>
            </div>
          )}
        </div>
        {archived && (
          <Alert tone="info" className="mb-3">
            This project is archived. Restore it as a draft to add or publish units.
          </Alert>
        )}

        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by availability">
          {[["", "All", allCount], ...AVAILABILITY_KEYS.map((k) => [k, AVAILABILITY_LABELS[k], counts[k] ?? 0])].map(([value, label, count]) => {
            const active = filters.availabilityStatus === value;
            return (
              <button
                key={value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter("availabilityStatus", value)}
                className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold ${
                  active ? "border-primary bg-primary text-white" : "border-line bg-white text-ink-soft hover:bg-subtle"
                }`}
              >
                {label}
                <span className={`tabular-nums ${active ? "text-white/80" : "text-muted"}`}>{count}</span>
              </button>
            );
          })}
        </div>
        <div className="mb-3 flex flex-wrap gap-2.5">
          <input
            type="search"
            aria-label="Search units"
            placeholder="Unit number or EP code"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-11 w-full rounded-md border border-field bg-white px-3.5 text-sm sm:w-56"
          />
          <select aria-label="Filter by unit type" value={filters.unitType} onChange={(e) => setFilter("unitType", e.target.value)} className={filterClass}>
            <option value="">All types</option>
            {UNIT_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select aria-label="Filter by floor" value={filters.floor} onChange={(e) => setFilter("floor", e.target.value)} className={filterClass}>
            <option value="">All floors</option>
            {FLOOR_OPTIONS.filter((o) => o.value !== "").map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select aria-label="Filter by website status" value={filters.publicationStatus} onChange={(e) => setFilter("publicationStatus", e.target.value)} className={filterClass}>
            <option value="">Any website status</option>
            {PUBLICATION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-hidden rounded-[10px] border border-line bg-white">
          {units.error ? (
            <div className="flex flex-col items-start gap-3 p-6">
              <Alert>{units.error}</Alert>
              <Button variant="secondary" onClick={() => setUnitsKey((k) => k + 1)}>
                Try again
              </Button>
            </div>
          ) : units.loading && units.units.length === 0 ? (
            <p className="flex items-center gap-2 p-6 text-muted" role="status">
              <Spinner size={18} /> Loading units…
            </p>
          ) : units.units.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-semibold">{filtered || filters.availabilityStatus ? "No unit matches" : "No units yet"}</p>
              <p className="mt-1 text-muted">
                {filtered || filters.availabilityStatus ? "Try other filters." : p.status === "completed" ? "Add units, or publish it as a past project without units." : "Add one unit, or many at once (e.g. shops G-01 to G-20)."}
              </p>
            </div>
          ) : (
            <UnitsTable units={units.units} base="/admin/units" dimmed={units.loading} />
          )}
        </div>
        {units.pagination && units.pagination.total > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-muted">
            <p>
              Showing {(units.pagination.page - 1) * units.pagination.limit + 1}–{Math.min(units.pagination.page * units.pagination.limit, units.pagination.total)} of {units.pagination.total}
            </p>
            {units.pagination.totalPages > 1 && (
              <div className="flex gap-2">
                <Button variant="secondary" disabled={page <= 1 || units.loading} onClick={() => setPage((x) => x - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" disabled={page >= units.pagination.totalPages || units.loading} onClick={() => setPage((x) => x + 1)}>
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      <BulkAddUnitsModal
        open={bulkOpen}
        projectId={id}
        onClose={() => setBulkOpen(false)}
        onDone={(created) => {
          setBulkOpen(false);
          setNotice(`${created} units were added as drafts. Check them, then publish the ones customers should see.`);
          setUnitsKey((k) => k + 1);
          loadProject();
        }}
      />
      <ConfirmDialog
        open={confirm === "archive"}
        title="Archive this project?"
        message={`${p.projectName} and ALL its units are hidden from the website and archived. Leads, visits and history stay. You can restore the project as a draft later, but units must be published again one by one.`}
        confirmLabel="Archive project and units"
        danger
        loading={busy === "archived"}
        onConfirm={() => changePublication("archived")}
        onClose={() => !busy && setConfirm("")}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title="Delete this project?"
        message={`${p.projectName}, its ${p.unitCounts?.total ?? 0} unit(s) and all photos are deleted for good. This is only possible because it was never published and has no leads or visits.`}
        confirmLabel="Delete permanently"
        danger
        loading={busy === "delete"}
        onConfirm={remove}
        onClose={() => !busy && setConfirm("")}
      />
    </>
  );
}
