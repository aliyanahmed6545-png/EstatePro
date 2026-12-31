import { useRef } from "react";
import { Link, useParams } from "react-router";
import useFetch from "../../hooks/useFetch.js";
import useBrand from "../../hooks/useBrand.js";
import usePageMeta from "../../hooks/usePageMeta.js";
import Badge from "../../components/ui/Badge.jsx";
import { Wrap, Breadcrumbs, DetailSkeleton, ErrorState, FactGrid } from "../../components/public/PublicUI.jsx";
import { Gallery } from "../../components/public/Cards.jsx";
import ContactActions from "../../components/public/ContactActions.jsx";
import InquiryForm from "../../components/public/InquiryForm.jsx";
import { AgentBox, LocationBox } from "./PropertyDetailPage.jsx";
import NotFoundPage from "../NotFoundPage.jsx";
import { getUnit } from "../../services/publicService.js";
import { UNIT_TYPE_LABELS, PROJECT_STATUS_LABELS, floorLabel, formatSize, formatUnitPrice, unitName } from "../../utils/project.js";
import { AVAILABILITY_LABELS, AVAILABILITY_TONES, PURPOSE_LABELS, formatLocation } from "../../utils/property.js";
import { exactPKR } from "../../utils/money.js";
import { listingMessage } from "../../utils/contact.js";

// Module 1 — /units/:slug: one shop, office, flat… inside a project. Inquiry → Lead with inquiryType "project_unit".
export default function UnitPublicPage() {
  const { slug } = useParams();
  const { data: u, loading, error, notFound, reload } = useFetch((signal) => getUnit(slug, signal), [slug]);
  if (loading) return <DetailSkeleton />;
  if (notFound) return <NotFoundPage what="unit" />;
  if (error)
    return (
      <Wrap className="py-12">
        <ErrorState message={error} onRetry={reload} />
      </Wrap>
    );
  return <Unit u={u} />;
}

function Unit({ u }) {
  const { agencyName } = useBrand();
  const formRef = useRef(null);
  const name = `${unitName(u)}, ${u.project.projectName}`;
  const title = u.title || name;
  const price = formatUnitPrice(u);
  const place = formatLocation(u.location);
  const message = listingMessage({ referenceCode: u.referenceCode, name, place, priceText: u.priceOnRequest ? null : price });
  usePageMeta(`${title} (${u.referenceCode})`, `${UNIT_TYPE_LABELS[u.unitType]} ${PURPOSE_LABELS[u.purpose]?.toLowerCase()} in ${u.project.projectName}, ${place}. ${price}.`);
  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    formRef.current?.querySelector("input")?.focus({ preventScroll: true });
  };

  const facts = [
    ["Type", UNIT_TYPE_LABELS[u.unitType]],
    ["Unit number", u.unitNumber],
    ["Floor", floorLabel(u.floor)],
    ["Block", u.block],
    ["Size", formatSize(u.area)],
    ["Bedrooms", u.bedrooms],
    ["Bathrooms", u.bathrooms],
    ["Project status", PROJECT_STATUS_LABELS[u.project.status]],
  ];

  const actions = (
    <div className="rounded-[10px] border border-line bg-white p-5">
      <p className="text-[13px] font-medium text-muted">{u.purpose === "rent" ? "Monthly rent" : "Price"}</p>
      <p className="text-[28px] font-bold leading-tight text-primary" data-testid="price">
        {price}
      </p>
      {!u.priceOnRequest && u.price > 0 && (
        <p className="text-[13px] text-muted">
          {exactPKR(u.price)}
          {u.isNegotiable ? " · Negotiable" : ""}
        </p>
      )}
      {u.installmentAvailable && <p className="mt-3 rounded-md bg-chip-brass p-3 text-[14px] text-chip-brass-text">Installments available{u.installmentNote ? `: ${u.installmentNote}` : ""}</p>}
      <div className="mt-5">
        <ContactActions whatsappMessage={message} onInquiry={scrollToForm} stacked />
      </div>
    </div>
  );

  return (
    <Wrap className="py-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Projects", to: "/projects" },
          { label: u.project.projectName, to: `/projects/${u.project.slug}` },
          { label: u.referenceCode },
        ]}
      />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <Gallery images={u.images?.length ? u.images : u.project.coverImage ? [u.project.coverImage] : []} title={title} />
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Badge tone={u.purpose === "rent" ? "blue" : "green"}>{PURPOSE_LABELS[u.purpose]}</Badge>
            <Badge tone={AVAILABILITY_TONES[u.availabilityStatus]}>{AVAILABILITY_LABELS[u.availabilityStatus]}</Badge>
            <span className="text-[13px] font-semibold uppercase tracking-[0.05em] text-brass-text" data-testid="ref-code">
              Ref {u.referenceCode}
            </span>
          </div>
          <h1 className="mt-3 text-[28px] font-bold leading-tight sm:text-[34px]">{title}</h1>
          <p className="mt-2 text-ink-soft">
            In{" "}
            <Link to={`/projects/${u.project.slug}`} className="font-semibold">
              {u.project.projectName}
            </Link>
            {place ? ` · ${formatLocation(u.location, { withCity: true })}` : ""}
          </p>
          <div className="mt-5 lg:hidden">{actions}</div>
          <div className="mt-6">
            <FactGrid facts={facts} testId="key-facts" />
          </div>
          {u.description && (
            <section className="mt-8" aria-labelledby="about-title">
              <h2 id="about-title" className="text-[22px] font-bold">
                About this unit
              </h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-soft">{u.description}</p>
            </section>
          )}
          {u.features?.length > 0 && (
            <section className="mt-8" aria-labelledby="features-title">
              <h2 id="features-title" className="text-[22px] font-bold">
                Features
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {u.features.map((f) => (
                  <li key={f} className="rounded-full border border-line bg-white px-3.5 py-1.5 text-[14px]">
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <LocationBox location={u.location} />
          <section ref={formRef} id="inquiry" className="mt-10 scroll-mt-24 rounded-[10px] border border-line bg-white p-5 sm:p-7" aria-labelledby="inquiry-title">
            <h2 id="inquiry-title" className="text-[22px] font-bold">
              Ask about {u.referenceCode}
            </h2>
            <p className="mb-5 mt-1 text-muted">Send your details and an agent from {agencyName} will call you back.</p>
            <InquiryForm target={{ referenceCode: u.referenceCode }} defaultMessage={`I'm interested in ${u.referenceCode} (${unitName(u)}). Please share details.`} />
          </section>
        </div>
        <aside className="hidden lg:block" aria-label="Price and contact">
          <div className="sticky top-[88px] flex flex-col gap-4">
            {actions}
            {u.agent && <AgentBox agent={u.agent} />}
            <Link to={`/projects/${u.project.slug}#units`} className="inline-flex min-h-11 items-center font-semibold">
              ← All units in {u.project.projectName}
            </Link>
          </div>
        </aside>
      </div>
      {u.agent && (
        <div className="mt-8 lg:hidden">
          <AgentBox agent={u.agent} />
        </div>
      )}
    </Wrap>
  );
}
