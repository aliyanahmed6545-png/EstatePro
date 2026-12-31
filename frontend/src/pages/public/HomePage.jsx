import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import useBrand from "../../hooks/useBrand.js";
import useFetch from "../../hooks/useFetch.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import { Wrap, btn, SectionHeader, CardGridSkeleton, ErrorState, EmptyState, Skeleton, WhatsAppIcon, FilterSelect } from "../../components/public/PublicUI.jsx";
import { PropertyCard, ProjectCard, AgentCard, PortfolioCard, listingPath } from "../../components/public/Cards.jsx";
import ContactActions from "../../components/public/ContactActions.jsx";
import { listProperties, listPlots, listProjects, listAgents, listPortfolio, listTestimonials, getLocations } from "../../services/publicService.js";
import { PROPERTY_TYPE_OPTIONS, PLOT_TYPE_OPTIONS, plotTags, formatArea, formatLocation, plotAddress } from "../../utils/property.js";
import { UNIT_TYPE_OPTIONS } from "../../utils/project.js";
import { listingPrice } from "../../utils/money.js";
import { CONSTRUCTION_SERVICE_LABELS } from "../../utils/lead.js";
import { whatsappLink } from "../../utils/contact.js";
import { societyOptions } from "../../utils/publicFilters.js";

// Module 1 — the homepage (design: docs/design/design-code/Main.dc.html).
// Each section loads its own data with useFetch, so one slow or failing section never blocks the rest.

const TABS = [
  { key: "sale", label: "Buy" },
  { key: "rent", label: "Rent" },
  { key: "plots", label: "Plots" },
  { key: "units", label: "Project units" },
];
const BUDGETS = [
  { value: "", label: "Any budget" },
  { value: "5000000", label: "Up to 50 Lakh" },
  { value: "10000000", label: "Up to 1 Crore" },
  { value: "20000000", label: "Up to 2 Crore" },
  { value: "50000000", label: "Up to 5 Crore" },
];
const RENT_BUDGETS = [
  { value: "", label: "Any budget" },
  { value: "50000", label: "Up to 50,000 / month" },
  { value: "100000", label: "Up to 1 Lakh / month" },
  { value: "250000", label: "Up to 2.5 Lakh / month" },
];
const SIZES = [
  { value: "", label: "Any size" },
  { value: "5", label: "5 Marla+" },
  { value: "10", label: "10 Marla+" },
  { value: "20", label: "1 Kanal+" },
];

export default function HomePage() {
  const brand = useBrand();
  usePageMeta(); // the agency's SEO title and description from Settings

  return (
    <>
      <Hero brand={brand} />
      <SearchCard />
      <Featured />
      <LatestPlots />
      <Projects />
      <Construction brand={brand} />
      <Agents />
      <Testimonials />
      <ContactStrip brand={brand} />
    </>
  );
}

function Hero({ brand }) {
  const wa = whatsappLink(brand.whatsappNumber, `Hi ${brand.agencyName}, I'm looking for a property. Please help.`);
  return (
    <section className="bg-white">
      <Wrap className="grid grid-cols-1 items-center gap-8 py-10 sm:py-14 lg:grid-cols-[1.05fr_1fr] lg:py-16">
        <div className="min-w-0">
          <p className="mb-4 text-[13px] font-semibold uppercase tracking-[0.08em] text-brass-text">Real estate agency{brand.city ? ` · ${brand.city}` : ""}</p>
          <h1 className="text-[34px] font-bold leading-[1.1] tracking-[-0.02em] sm:text-[46px] lg:text-[52px]">Houses, plots and shops you can trust, with an agent who answers.</h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-soft">
            {brand.description || "Verified listings, honest prices and site visits arranged the same week. Call, WhatsApp or send an inquiry."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/properties?purpose=sale" className={btn.primary}>
              Browse properties
            </Link>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className={btn.whatsapp}>
                <WhatsAppIcon /> WhatsApp us
              </a>
            )}
          </div>
        </div>
        <HeroPhoto />
      </Wrap>
    </section>
  );
}

// The hero photo is the cover of the newest featured listing; a calm placeholder until there is one
function HeroPhoto() {
  const { data } = useFetch((signal) => listProperties({ featured: "true", limit: 1 }, signal), []);
  const img = data?.properties?.[0]?.coverImage;
  return img?.url ? (
    <img src={img.url.replace("/image/upload/", "/image/upload/c_fill,w_900,h_640,q_auto,f_auto/")} alt="" className="aspect-[4/3] w-full rounded-[10px] bg-photo object-cover lg:aspect-[7/5]" />
  ) : (
    <div className="hidden aspect-[7/5] w-full rounded-[10px] bg-photo lg:block" aria-hidden="true" />
  );
}

// Search card: builds a URL like /properties?purpose=sale&society=Taxila%20Gardens&maxPrice=10000000
// and opens the listings page — the filters travel in the URL (see ListingsPage).
function SearchCard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("sale");
  const [form, setForm] = useState({ society: "", type: "", budget: "", size: "" });
  const { data: locations } = useFetch((signal) => getLocations(signal), []);
  const societies = useMemo(() => societyOptions(locations), [locations]);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const popular = societies.slice(0, 5);

  const go = (overrides = {}) => {
    const v = { ...form, ...overrides };
    const p = new URLSearchParams();
    if (v.society) {
      const [city, society] = v.society.split("|");
      p.set("city", city);
      p.set("society", society);
    }
    if (tab === "units") {
      navigate(`/projects${p.size ? `?${p}` : ""}`);
      return;
    }
    if (v.type) p.set("propertyType", v.type);
    if (v.budget) p.set("maxPrice", v.budget);
    if (v.size) {
      p.set("minArea", v.size);
      p.set("areaUnit", "marla");
    }
    if (tab === "plots") navigate(`/plots${p.size ? `?${p}` : ""}`);
    else {
      p.set("purpose", tab);
      navigate(`/properties?${p}`);
    }
  };

  const typeOptions = tab === "plots" ? PLOT_TYPE_OPTIONS : tab === "units" ? UNIT_TYPE_OPTIONS : PROPERTY_TYPE_OPTIONS;

  return (
    <Wrap className="relative z-10 -mt-2 lg:-mt-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className="rounded-[10px] border border-line bg-white p-4 shadow-sm sm:p-6"
        aria-label="Search listings"
      >
        <div role="tablist" aria-label="What are you looking for?" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => {
                setTab(t.key);
                setForm((f) => ({ ...f, type: "", budget: "" }));
              }}
              className={`-mb-px min-h-11 shrink-0 cursor-pointer border-b-2 px-3 text-[15px] font-semibold ${tab === t.key ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <FilterSelect label="Society / area" value={form.society} onChange={set("society")} options={societies} placeholder="All areas" selectClassName="min-h-12" />
          <FilterSelect label={tab === "units" ? "Unit type" : "Type"} value={form.type} onChange={set("type")} options={typeOptions} placeholder="Any type" disabled={tab === "units"} selectClassName="min-h-12" />
          <FilterSelect label="Budget" value={form.budget} onChange={set("budget")} options={tab === "rent" ? RENT_BUDGETS : BUDGETS} disabled={tab === "units"} selectClassName="min-h-12" />
          <FilterSelect label="Size" value={form.size} onChange={set("size")} options={SIZES} disabled={tab === "units"} selectClassName="min-h-12" />
          <button type="submit" className={`${btn.primary} cursor-pointer self-end sm:col-span-2 lg:col-span-1`}>
            Search
          </button>
        </div>
        {popular.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-muted">Popular:</span>
            {popular.map((s) => (
              <button key={s.value} type="button" onClick={() => go({ society: s.value })} className="min-h-9 cursor-pointer rounded-full border border-line bg-canvas px-3 text-ink-soft hover:border-primary hover:text-primary">
                {s.label}
              </button>
            ))}
          </div>
        )}
      </form>
    </Wrap>
  );
}

function Featured() {
  const { data, loading, error, reload } = useFetch((signal) => listProperties({ featured: "true", limit: 6 }, signal), []);
  return (
    <Wrap as="section" className="py-14" aria-labelledby="featured-title">
      <SectionHeader
        id="featured-title"
        title="Featured listings"
        subtitle="Hand-picked by our agents this week"
        action={
          <Link to="/properties?purpose=sale" className="inline-flex min-h-11 items-center font-semibold">
            View all properties →
          </Link>
        }
      />
      {loading ? (
        <CardGridSkeleton count={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data.properties.length ? (
        <EmptyState title="No featured listings yet" text="Browse all our properties instead." action={<Link to="/properties?purpose=sale" className={btn.primary}>Browse properties</Link>} />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.properties.map((p) => (
            <PropertyCard key={p.slug} property={p} />
          ))}
        </div>
      )}
    </Wrap>
  );
}

function LatestPlots() {
  const [category, setCategory] = useState("");
  const { data, loading, error, reload } = useFetch((signal) => listPlots({ plotCategory: category, limit: 6 }, signal), [category]);
  if (!loading && !error && !data.properties.length && !category) return null; // no plots at all: hide the section
  const pill = (value, label) => (
    <button
      type="button"
      aria-pressed={category === value}
      onClick={() => setCategory(value)}
      className={`min-h-11 cursor-pointer rounded-full border px-4 text-[14px] font-semibold ${category === value ? "border-primary bg-primary text-white" : "border-line bg-white text-ink-soft hover:border-primary"}`}
    >
      {label}
    </button>
  );
  return (
    <section className="border-y border-line bg-white py-14" aria-labelledby="plots-title">
      <Wrap>
        <SectionHeader
          id="plots-title"
          title="Latest plots"
          subtitle="Residential and commercial plots in our societies"
          action={
            <div className="flex flex-wrap gap-2">
              {pill("", "All")}
              {pill("residential", "Residential")}
              {pill("commercial", "Commercial")}
            </div>
          }
        />
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data.properties.length ? (
          <EmptyState title="No plots in this category right now" />
        ) : (
          <PlotTable plots={data.properties} />
        )}
        <div className="mt-6">
          <Link to={category ? `/plots?plotCategory=${category}` : "/plots"} className="inline-flex min-h-11 items-center font-semibold">
            View all plots →
          </Link>
        </div>
      </Wrap>
    </section>
  );
}

// A table on tablet/desktop; stacked rows on phones (a 7-column table cannot fit 320px)
function PlotTable({ plots }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-[10px] border border-line md:block">
        <table className="w-full text-left text-[14px]">
          <thead className="bg-subtle text-[12px] uppercase tracking-[0.05em] text-muted">
            <tr>
              {["Ref", "Plot", "Society / block", "Size", "Features", "Possession", "Price", ""].map((h, i) => (
                <th key={i} scope="col" className="px-4 py-3 font-semibold">
                  {h || <span className="sr-only">Open</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plots.map((p) => (
              <tr key={p.slug} className="border-t border-line-soft">
                <td className="px-4 py-3 font-semibold text-brass-text">{p.referenceCode}</td>
                <td className="px-4 py-3">{plotAddress(p.plotDetails) || p.title}</td>
                <td className="px-4 py-3">{formatLocation(p.location) || p.location?.city}</td>
                <td className="px-4 py-3 whitespace-nowrap">{formatArea(p.area)}</td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap gap-1">
                    {plotTags(p.plotDetails).map((t) => (
                      <span key={t} className="rounded bg-chip-green px-2 py-0.5 text-[12px] font-semibold text-chip-green-text">
                        {t}
                      </span>
                    ))}
                  </span>
                </td>
                <td className="px-4 py-3">{p.plotDetails?.possession === "available" ? "Yes" : "Not yet"}</td>
                <td className="px-4 py-3 font-bold whitespace-nowrap text-primary">{listingPrice(p)}</td>
                <td className="px-4 py-3">
                  <Link to={listingPath(p)} className="inline-flex min-h-11 items-center font-semibold" aria-label={`View plot ${p.referenceCode}`}>
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden">
        {plots.map((p) => (
          <li key={p.slug}>
            <Link to={listingPath(p)} className="block rounded-[10px] border border-line bg-white p-4 text-ink no-underline hover:border-primary hover:no-underline">
              <span className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-semibold text-brass-text">{p.referenceCode}</span>
                <span className="font-bold text-primary">{listingPrice(p)}</span>
              </span>
              <span className="mt-1 block font-semibold">{[formatArea(p.area), plotAddress(p.plotDetails)].filter(Boolean).join(" · ") || p.title}</span>
              <span className="block text-[14px] text-muted">{formatLocation(p.location) || p.location?.city}</span>
              {plotTags(p.plotDetails).length > 0 && <span className="mt-1 block text-[13px] text-ink-soft">{plotTags(p.plotDetails).join(" · ")}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Projects() {
  const { data, loading, error, reload } = useFetch((signal) => listProjects({ limit: 4 }, signal), []);
  if (!loading && !error && !data.projects.length) return null;
  return (
    <Wrap as="section" className="py-14" aria-labelledby="projects-title">
      <SectionHeader
        id="projects-title"
        title="Projects with units available"
        subtitle="Shops, offices and apartments in new and completed projects"
        action={
          <Link to="/projects" className="inline-flex min-h-11 items-center font-semibold">
            All projects →
          </Link>
        }
      />
      {loading ? (
        <CardGridSkeleton count={2} cols="lg:grid-cols-2" />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {data.projects.map((p) => (
            <ProjectCard key={p.slug} project={p} />
          ))}
        </div>
      )}
    </Wrap>
  );
}

function Construction({ brand }) {
  const navigate = useNavigate();
  const { data } = useFetch((signal) => listPortfolio({ limit: 3, featured: "true" }, signal), []);
  const builder = brand.constructionBrandName || brand.agencyName;
  const wa = whatsappLink(brand.whatsappNumber, `Hi ${builder}, I want to discuss a construction project.`);
  return (
    <section className="bg-primary-dark py-14 text-[#D5E1DB]" aria-labelledby="construction-title">
      <Wrap>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brass">Construction services · Built by {builder}</p>
            <h2 id="construction-title" className="mt-3 text-[28px] font-bold leading-tight text-white sm:text-[36px]">
              Have a plot? We can build on it.
            </h2>
            <p className="mt-4 max-w-lg leading-relaxed">Grey structure, complete houses, finishing, design and renovation. Tell us about your plot and get a free consultation.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/construction#consultation" className={btn.brass}>
                Request a consultation
              </Link>
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" className={btn.ghostDark}>
                  <WhatsAppIcon /> WhatsApp
                </a>
              )}
            </div>
          </div>
          <ul className="grid grid-cols-1 gap-x-8 gap-y-1 self-center sm:grid-cols-2">
            {Object.entries(CONSTRUCTION_SERVICE_LABELS)
              .filter(([k]) => k !== "other")
              .map(([k, label]) => (
                <li key={k} className="flex min-h-11 items-center gap-2.5 border-b border-white/10 text-white">
                  <span className="size-1.5 shrink-0 rounded-full bg-brass" aria-hidden="true" />
                  {label}
                </li>
              ))}
          </ul>
        </div>
        {data?.items?.length > 0 && (
          <div className="mt-12">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <h3 className="text-[20px] font-bold text-white">Our completed work</h3>
              <Link to="/construction#portfolio" className="inline-flex min-h-11 items-center font-semibold text-brass hover:text-white">
                See all work →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 text-ink sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((item) => (
                <PortfolioCard key={item.slug} item={item} onOpen={() => navigate("/construction#portfolio")} />
              ))}
            </div>
          </div>
        )}
      </Wrap>
    </section>
  );
}

function Agents() {
  const { data, loading } = useFetch((signal) => listAgents({ limit: 4 }, signal), []);
  if (loading || !data?.agents?.length) return null;
  return (
    <Wrap as="section" className="py-14" aria-labelledby="agents-title">
      <SectionHeader
        id="agents-title"
        title="Talk to an agent"
        subtitle="Local people who know every block"
        action={
          <Link to="/agents" className="inline-flex min-h-11 items-center font-semibold">
            All agents →
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {data.agents.map((a) => (
          <AgentCard key={a.slug} agent={a} compact />
        ))}
      </div>
    </Wrap>
  );
}

function Testimonials() {
  const { data } = useFetch((signal) => listTestimonials({ limit: 3 }, signal), []);
  if (!data?.length) return null;
  return (
    <section className="border-t border-line bg-white py-14" aria-labelledby="testimonials-title">
      <Wrap>
        <SectionHeader id="testimonials-title" title="What our clients say" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {data.map((t) => (
            <figure key={t.id} className="flex flex-col rounded-[10px] border border-line bg-canvas p-6" data-testid="testimonial">
              {t.rating > 0 && (
                <p className="mb-3 text-brass-text" aria-label={`${t.rating} out of 5 stars`}>
                  {"★".repeat(t.rating)}
                  <span className="text-line">{"★".repeat(5 - t.rating)}</span>
                </p>
              )}
              <blockquote className="flex-1 leading-relaxed text-ink-soft">“{t.text}”</blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                {t.photoUrl && <img src={t.photoUrl} alt="" className="size-10 rounded-full object-cover" />}
                <span>
                  <span className="block font-semibold">{t.customerName}</span>
                  {t.locationNote && <span className="block text-[13px] text-muted">{t.locationNote}</span>}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </Wrap>
    </section>
  );
}

function ContactStrip({ brand }) {
  return (
    <section className="border-t border-line bg-canvas py-12" aria-labelledby="contact-strip-title">
      <Wrap className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
        <div>
          <h2 id="contact-strip-title" className="text-[24px] font-bold sm:text-[28px]">
            Looking for something specific?
          </h2>
          <p className="mt-1 text-muted">Tell us what you need. An agent from {brand.agencyName} will call you back.</p>
        </div>
        <ContactActions
          whatsappMessage={`Hi ${brand.agencyName}, I'm looking for a property. Please help.`}
          inquiry={{ target: {}, title: "Send us a message", requireMessage: true, showVisitDate: false }}
        />
      </Wrap>
    </section>
  );
}
