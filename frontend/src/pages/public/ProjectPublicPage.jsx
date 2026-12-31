import { useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import useFetch from "../../hooks/useFetch.js";
import useBrand from "../../hooks/useBrand.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import Badge from "../../components/ui/Badge.jsx";
import { Wrap, Breadcrumbs, DetailSkeleton, ErrorState, EmptyState, Pagination, Skeleton, FilterSelect } from "../../components/public/PublicUI.jsx";
import { Gallery, UnitCard } from "../../components/public/Cards.jsx";
import ContactActions from "../../components/public/ContactActions.jsx";
import InquiryForm from "../../components/public/InquiryForm.jsx";
import { LocationBox } from "./PropertyDetailPage.jsx";
import NotFoundPage from "../NotFoundPage.jsx";
import { getProject, listProjectUnits } from "../../services/publicService.js";
import { readFilters, UNIT_FILTERS } from "../../utils/publicFilters.js";
import { PROJECT_STATUS_LABELS, PROJECT_STATUS_TONES, PROJECT_TYPE_LABELS, UNIT_TYPE_LABELS, floorLabel, formatMonth, formatSize, formatUnitPrice, unitName } from "../../utils/project.js";
import { AVAILABILITY_LABELS, AVAILABILITY_TONES, AVAILABILITY_OPTIONS, PURPOSE_OPTIONS, formatLocation } from "../../utils/property.js";
import { formatPKR } from "../../utils/money.js";

// Module 1 — /projects/:slug: one project, its units (filterable, in the URL) and the three contact options.
// "Send inquiry" here saves a Lead with inquiryType "project" (we send projectSlug, the server finds the project).

export default function ProjectPublicPage() {
  const { slug } = useParams();
  const { data: p, loading, error, notFound, reload } = useFetch((signal) => getProject(slug, signal), [slug]);
  if (loading) return <DetailSkeleton />;
  if (notFound) return <NotFoundPage what="project" />;
  if (error)
    return (
      <Wrap className="py-12">
        <ErrorState message={error} onRetry={reload} />
      </Wrap>
    );
  return <Project p={p} />;
}

function Project({ p }) {
  const { agencyName } = useBrand();
  const formRef = useRef(null);
  const place = formatLocation(p.location, { withCity: true });
  const units = (p.unitTypes ?? []).reduce((a, t) => ({ total: a.total + t.total, available: a.available + t.available }), { total: 0, available: 0 });
  const fromPrice = Math.min(...(p.unitTypes ?? []).map((t) => t.fromPrice).filter((n) => n > 0));
  const priceText = p.priceOnRequest ? "Price on request" : Number.isFinite(fromPrice) ? formatPKR(fromPrice) : p.startingPrice > 0 ? formatPKR(p.startingPrice) : "Price on request";
  const message = `Hi, I'm interested in ${p.projectName}${place ? ` in ${place}` : ""}${priceText !== "Price on request" ? ` (units from ${priceText})` : ""}. Please share available units and prices, or arrange a visit.`;
  usePageMeta(p.projectName, `${PROJECT_TYPE_LABELS[p.projectType]} in ${place}. ${units.available} units available. ${(p.description ?? "").slice(0, 90)}`);
  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    formRef.current?.querySelector("input")?.focus({ preventScroll: true });
  };
  const cover = p.images?.find((i) => i.isCover) ?? p.images?.[0];

  const stats = [
    ["Units", units.total || p.totalUnits],
    ["Available", units.available],
    ["Floors", p.numberOfFloors],
    [p.status === "completed" ? "Completed" : "Completion", formatMonth(p.actualCompletionDate || p.expectedCompletionDate)],
    ["Units from", Number.isFinite(fromPrice) && !p.priceOnRequest ? formatPKR(fromPrice) : null],
  ].filter(([, v]) => v || v === 0);

  return (
    <>
      {cover?.url ? (
        <img src={cover.url.replace("/image/upload/", "/image/upload/c_fill,w_1600,h_600,q_auto,f_auto/")} alt={p.projectName} className="block h-[220px] w-full bg-photo object-cover sm:h-[340px] lg:h-[420px]" />
      ) : (
        <div className="h-[140px] w-full bg-photo sm:h-[200px]" aria-hidden="true" />
      )}
      <Wrap className="py-8">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Projects", to: "/projects" }, { label: p.projectName }]} />
        <div className="flex flex-wrap gap-2">
          <Badge tone={PROJECT_STATUS_TONES[p.status]}>{PROJECT_STATUS_LABELS[p.status]}</Badge>
          {p.installmentAvailable && <Badge tone="brass">Installments available</Badge>}
        </div>
        <h1 className="mt-3 text-[30px] font-bold leading-tight sm:text-[40px]">{p.projectName}</h1>
        <p className="mt-2 text-ink-soft">{[PROJECT_TYPE_LABELS[p.projectType], place, p.developer?.name && `Developed by ${p.developer.name}`].filter(Boolean).join(" · ")}</p>

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid="project-stats">
          {stats.map(([k, v]) => (
            <div key={k} className="rounded-[10px] border border-line bg-white p-4">
              <dt className="text-[12px] font-medium uppercase tracking-[0.05em] text-muted">{k}</dt>
              <dd className="mt-1 text-[20px] font-bold text-primary">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <div className="mb-8 lg:hidden">
              <ActionsBox message={message} onInquiry={scrollToForm} installmentNote={p.installmentAvailable && p.installmentNote} />
            </div>
            <Units project={p} />

            {p.description && (
              <section className="mt-10" aria-labelledby="about-title">
                <h2 id="about-title" className="text-[22px] font-bold">
                  About {p.projectName}
                </h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-soft">{p.description}</p>
              </section>
            )}
            {p.amenities?.length > 0 && (
              <section className="mt-8" aria-labelledby="amenities-title">
                <h2 id="amenities-title" className="text-[22px] font-bold">
                  Amenities
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {p.amenities.map((a) => (
                    <li key={a} className="rounded-full border border-line bg-white px-3.5 py-1.5 text-[14px]">
                      {a}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {p.images?.length > 1 && (
              <section className="mt-10" aria-labelledby="gallery-title">
                <h2 id="gallery-title" className="mb-3 text-[22px] font-bold">
                  Gallery
                </h2>
                <Gallery images={p.images} title={p.projectName} />
              </section>
            )}
            {p.developer?.name && (
              <section className="mt-10 rounded-[10px] border border-line bg-white p-5" aria-labelledby="developer-title">
                <h2 id="developer-title" className="text-[18px] font-bold">
                  Developer: {p.developer.name}
                </h2>
                {p.developer.about && <p className="mt-2 text-ink-soft">{p.developer.about}</p>}
                {p.developer.website && (
                  <a href={p.developer.website} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold">
                    Developer website ↗
                  </a>
                )}
              </section>
            )}
            <LocationBox location={p.location} />

            <section ref={formRef} id="inquiry" className="mt-10 scroll-mt-24 rounded-[10px] border border-line bg-white p-5 sm:p-7" aria-labelledby="inquiry-title">
              <h2 id="inquiry-title" className="text-[22px] font-bold">
                Ask about {p.projectName}
              </h2>
              <p className="mb-5 mt-1 text-muted">Prices, payment plans or a site visit: {agencyName} will call you back.</p>
              <InquiryForm target={{ projectSlug: p.slug }} defaultMessage={`Please share available units and payment plans for ${p.projectName}.`} />
            </section>
          </div>

          <aside className="hidden lg:block" aria-label="Contact">
            <div className="sticky top-[88px]">
              <ActionsBox message={message} onInquiry={scrollToForm} installmentNote={p.installmentAvailable && p.installmentNote} />
            </div>
          </aside>
        </div>
      </Wrap>
    </>
  );
}

function ActionsBox({ message, onInquiry, installmentNote }) {
  return (
    <div className="rounded-[10px] border border-line bg-white p-5">
      <h2 className="text-[18px] font-bold">Interested in this project?</h2>
      <p className="mb-4 mt-1 text-[14px] text-muted">Ask for prices, floor plans and payment plans.</p>
      {installmentNote && <p className="mb-4 rounded-md bg-chip-brass p-3 text-[14px] text-chip-brass-text">{installmentNote}</p>}
      <ContactActions whatsappMessage={message} onInquiry={onInquiry} stacked />
    </div>
  );
}

// The units of this project, with their own filters in the URL (?unitType=shop&floor=0)
function Units({ project }) {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params, UNIT_FILTERS);
  const key = new URLSearchParams(filters).toString();
  const { data, loading, error, reload } = useFetch((signal) => listProjectUnits(project.slug, { ...filters, limit: 24 }, signal), [project.slug, key]);
  const update = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    next.delete("page");
    setParams(next, { preventScrollReset: true });
  };
  const typeOptions = (project.unitTypes ?? []).map((t) => ({ value: t.unitType, label: `${UNIT_TYPE_LABELS[t.unitType]} (${t.available} available)` }));
  const select = (label, k, options, placeholder) => <FilterSelect label={label} value={filters[k]} options={options} onChange={(v) => update(k, v)} placeholder={placeholder} />;
  const floorOptions = [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => !project.numberOfFloors || n < project.numberOfFloors).map((n) => ({ value: String(n), label: floorLabel(n) }));

  return (
    <section id="units" aria-labelledby="units-title" className="scroll-mt-24">
      <h2 id="units-title" className="text-[24px] font-bold">
        Units
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Filter units">
        {select("Unit type", "unitType", typeOptions, "All types")}
        {select("Floor", "floor", floorOptions, "Any floor")}
        {select("For", "purpose", PURPOSE_OPTIONS, "Sale or rent")}
        {select("Availability", "availabilityStatus", AVAILABILITY_OPTIONS, "Any")}
      </div>
      <div className="mt-5">
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data.units.length ? (
          <EmptyState title={key ? "No units match these filters" : "Units will be listed soon"} text="Send an inquiry and we will tell you what is available." />
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-[10px] border border-line bg-white md:block">
              <table className="w-full text-left text-[14px]" data-testid="units-table">
                <thead className="bg-subtle text-[12px] uppercase tracking-[0.05em] text-muted">
                  <tr>
                    {["Ref", "Unit", "Floor", "Size", "Price", "Status", ""].map((h, i) => (
                      <th key={i} scope="col" className="px-4 py-3 font-semibold">
                        {h || <span className="sr-only">Open</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.units.map((u) => (
                    <tr key={u.slug} className="border-t border-line-soft">
                      <td className="px-4 py-3 font-semibold text-brass-text">{u.referenceCode}</td>
                      <td className="px-4 py-3 font-semibold">{unitName(u)}</td>
                      <td className="px-4 py-3">{floorLabel(u.floor) || "—"}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatSize(u.area)}</td>
                      <td className="px-4 py-3 font-bold whitespace-nowrap text-primary">{formatUnitPrice(u)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={AVAILABILITY_TONES[u.availabilityStatus]}>{AVAILABILITY_LABELS[u.availabilityStatus]}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/units/${u.slug}`} className="inline-flex min-h-11 items-center font-semibold" aria-label={`View ${unitName(u)}`}>
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:hidden">
              {data.units.map((u) => (
                <UnitCard key={u.slug} unit={u} />
              ))}
            </div>
            <Pagination pagination={data.pagination} label="units" />
          </>
        )}
      </div>
    </section>
  );
}
