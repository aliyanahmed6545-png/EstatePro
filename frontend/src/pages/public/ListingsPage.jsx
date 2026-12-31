import { useEffect, useId, useState } from "react";
import { Link, useSearchParams } from "react-router";
import useFetch from "../../hooks/useFetch.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import { Wrap, btn, Breadcrumbs, CardGridSkeleton, ErrorState, EmptyState, Pagination, FilterSelect } from "../../components/public/PublicUI.jsx";
import { PropertyCard } from "../../components/public/Cards.jsx";
import { listProperties, listPlots, getLocations } from "../../services/publicService.js";
import { readFilters, LISTING_FILTERS, locationLevels, SALE_PRICES, RENT_PRICES } from "../../utils/publicFilters.js";
import { PROPERTY_TYPE_OPTIONS, PLOT_TYPE_OPTIONS, PROPERTY_TYPE_LABELS, AREA_UNIT_OPTIONS, AREA_UNIT_LABELS, PLOT_CATEGORY_LABELS, POSSESSION_OPTIONS, DEVELOPMENT_OPTIONS } from "../../utils/property.js";
import { formatPKR } from "../../utils/money.js";

// Module 1 — /properties?purpose=sale|rent and /plots.
//
// The filters live in the URL. The flow on every change:
//   user picks "Corner"  →  setParams()  →  URL becomes /plots?isCorner=true
//   →  useSearchParams gives the new params  →  useFetch runs again  →  GET /api/public/plots?isCorner=true
//   →  the backend filters in MongoDB  →  the cards re-render.

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "size_asc", label: "Size: small to large" },
  { value: "size_desc", label: "Size: large to small" },
];

export default function ListingsPage({ mode = "properties" }) {
  const [params, setParams] = useSearchParams();
  const isPlots = mode === "plots";
  const filters = readFilters(params, LISTING_FILTERS);
  if (isPlots) delete filters.minBedrooms;
  const purpose = isPlots ? filters.purpose : filters.purpose ?? "sale";
  const key = new URLSearchParams(filters).toString();

  const { data, loading, error, reload } = useFetch(
    (signal) => (isPlots ? listPlots({ ...filters }, signal) : listProperties({ ...filters, purpose }, signal)),
    [key, mode]
  );
  const { data: locations } = useFetch((signal) => getLocations(signal), []);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const heading = isPlots ? "Plots for sale" : purpose === "rent" ? "Properties for rent" : "Properties for sale";
  const where = [filters.society, filters.city].filter(Boolean).join(", ");
  usePageMeta(`${heading}${where ? ` in ${where}` : ""}`, `Browse ${heading.toLowerCase()}${where ? ` in ${where}` : ""}. Prices in PKR, verified listings, call or WhatsApp an agent.`);

  // Change one or more filters. Any filter change goes back to page 1.
  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === "" || v == null || v === false) next.delete(k);
      else next.set(k, String(v));
    }
    if (!("page" in changes)) next.delete("page");
    setParams(next);
  };
  const clearAll = () => setParams(isPlots ? {} : { purpose });

  const chips = activeChips(filters, isPlots);
  const total = data?.pagination?.total;

  return (
    <Wrap className="py-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: isPlots ? "Plots" : purpose === "rent" ? "Rent" : "Buy" }]} />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-tight sm:text-[34px]">
            {heading}
            {where && <span className="text-muted"> in {where}</span>}
          </h1>
          <p className="mt-1 text-muted" aria-live="polite">
            {loading ? "Loading…" : total != null ? `${total} ${total === 1 ? "listing" : "listings"} found` : ""}
          </p>
        </div>
      </div>

      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-line" role="navigation" aria-label="Listing type">
        {[
          { to: "/properties?purpose=sale", label: "Buy", on: !isPlots && purpose === "sale" },
          { to: "/properties?purpose=rent", label: "Rent", on: !isPlots && purpose === "rent" },
          { to: "/plots", label: "Plots only", on: isPlots },
        ].map((t) => (
          <Link
            key={t.to}
            to={t.to}
            aria-current={t.on ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 px-3 font-semibold no-underline hover:no-underline ${t.on ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[280px_1fr]">
        {/* Phones/tablets: filters open in a panel; desktop: always-visible sidebar */}
        <div className="lg:hidden">
          <button type="button" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} aria-controls="filters" className={`${btn.outline} w-full cursor-pointer`}>
            {filtersOpen ? "Hide filters" : `Filters${chips.length ? ` (${chips.length})` : ""}`}
          </button>
        </div>
        <aside id="filters" className={`${filtersOpen ? "block" : "hidden"} lg:block`} aria-label="Filters">
          <FilterPanel filters={filters} isPlots={isPlots} purpose={purpose} locations={locations} update={update} clearAll={clearAll} total={total} onDone={() => setFiltersOpen(false)} />
        </aside>

        <section className="min-w-0" aria-label="Results">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <ul className="flex flex-wrap gap-2" aria-label="Active filters">
              {chips.map((c) => (
                <li key={c.label}>
                  <button
                    type="button"
                    onClick={() => update(c.clear)}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-3 text-[13px] font-semibold text-ink-soft hover:border-primary"
                    aria-label={`Remove filter ${c.label}`}
                  >
                    {c.label} <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
              {chips.length > 1 && (
                <li>
                  <button type="button" onClick={clearAll} className="inline-flex min-h-9 cursor-pointer items-center px-2 text-[13px] font-semibold text-primary">
                    Clear all
                  </button>
                </li>
              )}
            </ul>
            <div className="flex items-center gap-2 text-[14px] text-muted">
              <label htmlFor="sort">Sort</label>
              <select id="sort" value={filters.sort ?? "newest"} onChange={(e) => update({ sort: e.target.value === "newest" ? "" : e.target.value })} className="min-h-11 rounded-md border border-field bg-white px-3 text-[14px] text-ink">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <CardGridSkeleton count={6} cols="sm:grid-cols-2 xl:grid-cols-3" />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data.properties.length ? (
            <EmptyState
              title="No listings match these filters"
              text="Try removing a filter, or tell us what you need and an agent will look for it."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  {chips.length > 0 && (
                    <button type="button" onClick={clearAll} className={`${btn.outline} cursor-pointer`}>
                      Clear filters
                    </button>
                  )}
                  <Link to="/contact" className={btn.primary}>
                    Ask an agent
                  </Link>
                </div>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {data.properties.map((p) => (
                  <PropertyCard key={p.slug} property={p} />
                ))}
              </div>
              <Pagination pagination={data.pagination} label="listings" />
            </>
          )}
        </section>
      </div>
    </Wrap>
  );
}

// "Taxila Gardens ×", "Corner ×" … each chip knows which URL keys it removes
function activeChips(f, isPlots) {
  const unit = AREA_UNIT_LABELS[f.areaUnit ?? "marla"];
  const chips = [];
  if (f.search) chips.push({ label: `“${f.search}”`, clear: { search: "" } });
  if (f.city) chips.push({ label: f.city, clear: { city: "", society: "", phase: "", block: "" } });
  if (f.society) chips.push({ label: f.society, clear: { society: "", phase: "", block: "" } });
  if (f.phase) chips.push({ label: f.phase, clear: { phase: "", block: "" } });
  if (f.block) chips.push({ label: `Block ${f.block}`, clear: { block: "" } });
  if (f.propertyType) chips.push({ label: PROPERTY_TYPE_LABELS[f.propertyType], clear: { propertyType: "" } });
  if (f.minPrice) chips.push({ label: `From ${formatPKR(Number(f.minPrice))}`, clear: { minPrice: "" } });
  if (f.maxPrice) chips.push({ label: `Up to ${formatPKR(Number(f.maxPrice))}`, clear: { maxPrice: "" } });
  if (f.minArea) chips.push({ label: `${f.minArea}+ ${unit}`, clear: { minArea: "" } });
  if (f.maxArea) chips.push({ label: `Up to ${f.maxArea} ${unit}`, clear: { maxArea: "" } });
  if (f.minBedrooms && !isPlots) chips.push({ label: `${f.minBedrooms}+ beds`, clear: { minBedrooms: "" } });
  if (f.plotCategory) chips.push({ label: PLOT_CATEGORY_LABELS[f.plotCategory], clear: { plotCategory: "" } });
  if (f.isCorner) chips.push({ label: "Corner", clear: { isCorner: "" } });
  if (f.isParkFacing) chips.push({ label: "Park facing", clear: { isParkFacing: "" } });
  if (f.isMainRoadFacing) chips.push({ label: "Main road", clear: { isMainRoadFacing: "" } });
  if (f.possession) chips.push({ label: f.possession === "available" ? "Possession available" : "No possession yet", clear: { possession: "" } });
  if (f.developmentStatus) chips.push({ label: f.developmentStatus === "developed" ? "Developed" : "Under development", clear: { developmentStatus: "" } });
  return chips;
}

const fieldCls = "min-h-11 w-full rounded-md border border-field bg-white px-3 text-[15px] text-ink";

const Select = ({ placeholder = "Any", ...props }) => <FilterSelect placeholder={placeholder} {...props} />;

function Check({ label, checked, onChange }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
      <input type="checkbox" className="size-[18px] accent-primary" checked={!!checked} onChange={(e) => onChange(e.target.checked ? "true" : "")} />
      {label}
    </label>
  );
}

function FilterPanel({ filters: f, isPlots, purpose, locations, update, clearAll, total, onDone }) {
  const levels = locationLevels(locations, f);
  const [search, setSearch] = useState(f.search ?? "");
  useEffect(() => setSearch(f.search ?? ""), [f.search]);
  const prices = purpose === "rent" ? RENT_PRICES : SALE_PRICES;
  const priceOptions = prices.map((n) => ({ value: String(n), label: formatPKR(n, { perMonth: purpose === "rent" }) }));
  const typeOptions = isPlots ? PLOT_TYPE_OPTIONS : [...PROPERTY_TYPE_OPTIONS, ...PLOT_TYPE_OPTIONS];

  return (
    <div className="flex flex-col gap-4 rounded-[10px] border border-line bg-white p-5 lg:sticky lg:top-[88px]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          update({ search: search.trim() });
        }}
        role="search"
      >
        <label htmlFor="listing-search" className="mb-1.5 block text-[13px] font-medium text-ink-soft">
          Search title or reference
        </label>
        <span className="flex gap-2">
          <input id="listing-search" className={fieldCls} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. EP-1042" maxLength={100} />
          <button type="submit" className={`${btn.primary} min-h-11 cursor-pointer px-3 text-[14px]`}>
            Go
          </button>
        </span>
      </form>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Location</legend>
        <Select label="City" value={f.city} options={levels.cities} placeholder="All cities" onChange={(v) => update({ city: v, society: "", phase: "", block: "" })} />
        <Select label="Society / area" value={f.society} options={levels.societies} placeholder={f.city ? "All societies" : "Choose a city first"} disabled={!f.city} onChange={(v) => update({ society: v, phase: "", block: "" })} />
        {levels.phases.length > 0 && <Select label="Phase" value={f.phase} options={levels.phases} onChange={(v) => update({ phase: v, block: "" })} />}
        {levels.blocks.length > 0 && <Select label="Block" value={f.block} options={levels.blocks} onChange={(v) => update({ block: v })} />}
      </fieldset>

      <Select label={isPlots ? "Plot type" : "Property type"} value={f.propertyType} options={typeOptions} placeholder="All types" onChange={(v) => update({ propertyType: v })} />

      <fieldset>
        <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Price (PKR)</legend>
        <div className="grid grid-cols-2 gap-2">
          <Select label="Min" value={f.minPrice} options={priceOptions} placeholder="No min" onChange={(v) => update({ minPrice: v })} />
          <Select label="Max" value={f.maxPrice} options={priceOptions} placeholder="No max" onChange={(v) => update({ maxPrice: v })} />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Size</legend>
        <div className="grid grid-cols-3 gap-2">
          <NumberBox label="Min" value={f.minArea} onCommit={(v) => update({ minArea: v })} />
          <NumberBox label="Max" value={f.maxArea} onCommit={(v) => update({ maxArea: v })} />
          <FilterSelect label="Unit" value={f.areaUnit ?? "marla"} options={AREA_UNIT_OPTIONS} selectClassName="px-1.5" onChange={(v) => update({ areaUnit: v === "marla" ? "" : v })} />
        </div>
      </fieldset>

      {!isPlots && (
        <fieldset>
          <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Bedrooms</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {["", "2", "3", "4"].map((n) => (
              <button
                key={n || "any"}
                type="button"
                aria-pressed={(f.minBedrooms ?? "") === n}
                onClick={() => update({ minBedrooms: n })}
                className={`min-h-11 cursor-pointer rounded-md border text-[14px] font-semibold ${(f.minBedrooms ?? "") === n ? "border-primary bg-primary text-white" : "border-field bg-white text-ink-soft"}`}
              >
                {n ? `${n}+` : "Any"}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {isPlots && (
        <>
          <Select
            label="Category"
            value={f.plotCategory}
            options={Object.entries(PLOT_CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
            placeholder="Residential & commercial"
            onChange={(v) => update({ plotCategory: v })}
          />
          <fieldset>
            <legend className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Plot options</legend>
            <Check label="Corner" checked={f.isCorner} onChange={(v) => update({ isCorner: v })} />
            <Check label="Park facing" checked={f.isParkFacing} onChange={(v) => update({ isParkFacing: v })} />
            <Check label="Main road" checked={f.isMainRoadFacing} onChange={(v) => update({ isMainRoadFacing: v })} />
          </fieldset>
          <Select label="Possession" value={f.possession} options={POSSESSION_OPTIONS} onChange={(v) => update({ possession: v })} />
          <Select label="Development" value={f.developmentStatus} options={DEVELOPMENT_OPTIONS} onChange={(v) => update({ developmentStatus: v })} />
        </>
      )}

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <button type="button" onClick={onDone} className={`${btn.primary} cursor-pointer lg:hidden`}>
          Show {total ?? ""} results
        </button>
        <button type="button" onClick={clearAll} className={`${btn.outline} cursor-pointer`}>
          Clear filters
        </button>
      </div>
    </div>
  );
}

// A number box that changes the URL when you leave it or press Enter (not on every key press)
function NumberBox({ label, value, onCommit }) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  const commit = () => {
    const clean = /^\d+(\.\d+)?$/.test(v) && Number(v) > 0 ? v : "";
    if (clean !== (value ?? "")) onCommit(clean);
  };
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>
      <input
        id={id}
        className={`${fieldCls} px-2`}
        inputMode="decimal"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
      />
    </div>
  );
}
