import { useRef } from "react";
import { Link, Navigate, useParams } from "react-router";
import useFetch from "../../hooks/useFetch.js";
import useBrand from "../../hooks/useBrand.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import Badge from "../../components/ui/Badge.jsx";
import { Wrap, Breadcrumbs, DetailSkeleton, ErrorState, FactGrid, CardGridSkeleton } from "../../components/public/PublicUI.jsx";
import { Gallery, PropertyCard, AgentPhoto, listingPath } from "../../components/public/Cards.jsx";
import ContactActions from "../../components/public/ContactActions.jsx";
import InquiryForm from "../../components/public/InquiryForm.jsx";
import NotFoundPage from "../NotFoundPage.jsx";
import { getProperty, getPlot, listProperties, listPlots } from "../../services/publicService.js";
import {
  PROPERTY_TYPE_LABELS,
  PURPOSE_LABELS,
  AVAILABILITY_LABELS,
  AVAILABILITY_TONES,
  PLOT_CATEGORY_LABELS,
  POSSESSION_LABELS,
  DEVELOPMENT_LABELS,
  formatArea,
  formatLocation,
  isPlotType,
  plotAddress,
} from "../../utils/property.js";
import { listingPrice, exactPKR } from "../../utils/money.js";
import { listingMessage } from "../../utils/contact.js";
import { formatDate } from "../../utils/format.js";

// Module 1 — one property or standalone plot: /properties/:slug and /plots/:slug.
// The three contact options (WhatsApp, Send inquiry, Call now) come from the ONE shared ContactActions component.

export default function PropertyDetailPage({ mode = "properties" }) {
  const { slug } = useParams();
  const { data: p, loading, error, notFound, reload } = useFetch((signal) => (mode === "plots" ? getPlot(slug, signal) : getProperty(slug, signal)), [slug, mode]);

  if (loading) return <DetailSkeleton />;
  if (notFound) return <NotFoundPage what="listing" />;
  if (error)
    return (
      <Wrap className="py-12">
        <ErrorState message={error} onRetry={reload} />
      </Wrap>
    );
  // One address per listing: a plot opened under /properties moves to /plots
  if (mode === "properties" && isPlotType(p.propertyType)) return <Navigate to={listingPath(p)} replace />;
  return <Detail p={p} />;
}

function Detail({ p }) {
  const { agencyName } = useBrand();
  const formRef = useRef(null);
  const plot = isPlotType(p.propertyType);
  const place = formatLocation(p.location);
  const fullPlace = formatLocation(p.location, { withCity: true });
  const price = listingPrice(p);
  const message = listingMessage({ referenceCode: p.referenceCode, name: p.title, place, priceText: p.priceOnRequest ? null : price });
  usePageMeta(`${p.title} (${p.referenceCode})`, `${PROPERTY_TYPE_LABELS[p.propertyType]} ${PURPOSE_LABELS[p.purpose]?.toLowerCase()} in ${fullPlace}. ${price}. ${(p.description ?? "").slice(0, 90)}`);

  const facts = plot
    ? [
        ["Type", PROPERTY_TYPE_LABELS[p.propertyType]],
        ["Area", formatArea(p.area)],
        ["Plot", plotAddress(p.plotDetails)],
        ["Category", PLOT_CATEGORY_LABELS[p.plotDetails?.plotCategory]],
        ["Possession", p.plotDetails && (p.plotDetails.possession === "available" ? "Available" : "Not yet")],
        ["Development", DEVELOPMENT_LABELS[p.plotDetails?.developmentStatus]],
        ["Listed", p.publishedAt && formatDate(p.publishedAt)],
      ]
    : [
        ["Type", PROPERTY_TYPE_LABELS[p.propertyType]],
        ["Area", formatArea(p.area)],
        ["Bedrooms", p.bedrooms],
        ["Bathrooms", p.bathrooms],
        ["Floors", p.floors],
        ["Furnished", p.furnished ? { furnished: "Furnished", semi_furnished: "Semi-furnished", unfurnished: "Unfurnished" }[p.furnished] ?? p.furnished : null],
        ["Listed", p.publishedAt && formatDate(p.publishedAt)],
      ];
  const plotFeatures = plot ? [p.plotDetails?.isCorner && "Corner plot", p.plotDetails?.isParkFacing && "Park facing", p.plotDetails?.isMainRoadFacing && "Main road facing", POSSESSION_LABELS[p.plotDetails?.possession]].filter(Boolean) : [];
  const features = [...plotFeatures, ...(p.features ?? [])];
  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    formRef.current?.querySelector("input")?.focus({ preventScroll: true });
  };

  return (
    <Wrap className="py-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          plot ? { label: "Plots", to: "/plots" } : { label: p.purpose === "rent" ? "Rent" : "Buy", to: `/properties?purpose=${p.purpose}` },
          p.location?.society && { label: p.location.society, to: `/${plot ? "plots" : "properties"}?${new URLSearchParams({ ...(plot ? {} : { purpose: p.purpose }), city: p.location.city, society: p.location.society })}` },
          { label: p.referenceCode },
        ].filter(Boolean)}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <Gallery images={p.images} title={p.title} />

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Badge tone={p.purpose === "rent" ? "blue" : "green"}>{PURPOSE_LABELS[p.purpose]}</Badge>
            <Badge tone={AVAILABILITY_TONES[p.availabilityStatus]}>{AVAILABILITY_LABELS[p.availabilityStatus]}</Badge>
            <span className="text-[13px] font-semibold uppercase tracking-[0.05em] text-brass-text" data-testid="ref-code">
              Ref {p.referenceCode}
            </span>
          </div>
          <h1 className="mt-3 text-[28px] font-bold leading-tight sm:text-[34px]">{p.title}</h1>
          <p className="mt-2 text-ink-soft">{[p.location?.address, fullPlace].filter(Boolean).join(", ")}</p>
          {/* Phones: price + actions right under the title (the sidebar is far below) */}
          <div className="mt-5 lg:hidden">
            <PriceBox p={p} price={price} />
            <div className="mt-4">
              <ContactActions whatsappMessage={message} onInquiry={scrollToForm} stacked />
            </div>
          </div>

          <div className="mt-6">
            <FactGrid facts={facts} testId="key-facts" />
          </div>

          {p.description && (
            <section className="mt-8" aria-labelledby="about-title">
              <h2 id="about-title" className="text-[22px] font-bold">
                About this {plot ? "plot" : "property"}
              </h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-soft">{p.description}</p>
            </section>
          )}

          {features.length > 0 && (
            <section className="mt-8" aria-labelledby="features-title">
              <h2 id="features-title" className="text-[22px] font-bold">
                Features
              </h2>
              <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                {features.map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0E3B2E" strokeWidth="2.5" aria-hidden="true" className="shrink-0">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <LocationBox location={p.location} />

          <section ref={formRef} className="mt-10 scroll-mt-24 rounded-[10px] border border-line bg-white p-5 sm:p-7" aria-labelledby="inquiry-title" id="inquiry">
            <h2 id="inquiry-title" className="text-[22px] font-bold">
              Ask about {p.referenceCode}
            </h2>
            <p className="mb-5 mt-1 text-muted">Send your details and an agent from {agencyName} will call you back.</p>
            <InquiryForm target={{ referenceCode: p.referenceCode }} defaultMessage={`I'm interested in ${p.referenceCode}. Please share details.`} />
          </section>
        </div>

        <aside className="hidden lg:block" aria-label="Price and contact">
          <div className="sticky top-[88px] flex flex-col gap-4">
            <div className="rounded-[10px] border border-line bg-white p-5">
              <PriceBox p={p} price={price} />
              <div className="mt-5">
                <ContactActions whatsappMessage={message} onInquiry={scrollToForm} stacked />
              </div>
              <div className="mt-4 rounded-md bg-canvas p-3 text-[13px] text-ink-soft">
                <p className="mb-1 font-semibold text-muted">WhatsApp message</p>
                <p data-testid="wa-preview">{message}</p>
              </div>
            </div>
            {p.agent && <AgentBox agent={p.agent} />}
          </div>
        </aside>
      </div>

      {p.agent && (
        <div className="mt-8 lg:hidden">
          <AgentBox agent={p.agent} />
        </div>
      )}
      <Similar p={p} />
    </Wrap>
  );
}

function PriceBox({ p, price }) {
  return (
    <div>
      <p className="text-[13px] font-medium text-muted">{p.purpose === "rent" ? "Monthly rent" : "Demand price"}</p>
      <p className="text-[28px] font-bold leading-tight text-primary" data-testid="price">
        {price}
      </p>
      {!p.priceOnRequest && p.price > 0 && (
        <p className="text-[13px] text-muted">
          {exactPKR(p.price)}
          {p.isNegotiable ? " · Negotiable" : ""}
        </p>
      )}
    </div>
  );
}

export function AgentBox({ agent }) {
  return (
    <div className="flex items-center gap-4 rounded-[10px] border border-line bg-white p-5">
      <AgentPhoto agent={agent} size={56} />
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">Listing agent</p>
        <p className="font-semibold">{agent.name}</p>
        {agent.slug && (
          <Link to={`/agents/${agent.slug}`} className="inline-flex min-h-11 items-center text-[14px] font-semibold">
            View profile →
          </Link>
        )}
      </div>
    </div>
  );
}

export function LocationBox({ location }) {
  if (!location) return null;
  const rows = [
    ["City", location.city],
    ["Society / area", location.society],
    ["Phase", location.phase],
    ["Block", location.block],
    ["Address", location.address],
  ].filter(([, v]) => v);
  return (
    <section className="mt-8" aria-labelledby="location-title">
      <h2 id="location-title" className="text-[22px] font-bold">
        Location
      </h2>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="text-muted">{k}:</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {location.mapUrl && (
        <a href={location.mapUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center font-semibold">
          Open in Google Maps ↗
        </a>
      )}
    </section>
  );
}

// "Similar properties in Taxila Gardens": same type and society, this listing left out
function Similar({ p }) {
  const plot = isPlotType(p.propertyType);
  const { data, loading } = useFetch(
    (signal) => (plot ? listPlots({ society: p.location?.society, city: p.location?.city, limit: 4 }, signal) : listProperties({ propertyType: p.propertyType, purpose: p.purpose, society: p.location?.society, city: p.location?.city, limit: 4 }, signal)),
    [p.slug]
  );
  const items = (data?.properties ?? []).filter((x) => x.slug !== p.slug).slice(0, 3);
  if (loading) return <div className="mt-14"><CardGridSkeleton count={3} /></div>;
  if (!items.length) return null;
  return (
    <section className="mt-14" aria-labelledby="similar-title">
      <h2 id="similar-title" className="mb-5 text-[24px] font-bold">
        Similar {plot ? "plots" : "properties"}
        {p.location?.society ? ` in ${p.location.society}` : ""}
      </h2>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((x) => (
          <PropertyCard key={x.slug} property={x} />
        ))}
      </div>
    </section>
  );
}
