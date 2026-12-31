import { useState } from "react";
import { Link } from "react-router";
import Badge from "../ui/Badge.jsx";
import Modal from "../ui/Modal.jsx";
import { Photo, btn, WhatsAppIcon, PhoneIcon } from "./PublicUI.jsx";
import { PROPERTY_TYPE_LABELS, PURPOSE_LABELS, AVAILABILITY_LABELS, AVAILABILITY_TONES, formatFacts, formatLocation, isPlotType, thumbnailUrl } from "../../utils/property.js";
import { PROJECT_STATUS_LABELS, PROJECT_STATUS_TONES, PROJECT_TYPE_LABELS, formatUnitPrice, formatSize, floorLabel, unitName } from "../../utils/project.js";
import { listingPrice, formatPKR } from "../../utils/money.js";
import { CONSTRUCTION_SERVICE_LABELS } from "../../utils/lead.js";
import { whatsappLink, telLink } from "../../utils/contact.js";

// Module 1 — the cards of the public website. Each card gets ONE object as a prop and shows it:
//   <PropertyCard property={p} />   ← the same component on Home, listings, agent profile, "similar"
// Change the card once, every page that uses it changes.

export const listingPath = (p) => `/${isPlotType(p.propertyType) ? "plots" : "properties"}/${p.slug}`;

export function PropertyCard({ property: p }) {
  const place = formatLocation(p.location) || p.location?.city;
  const sold = p.availabilityStatus && p.availabilityStatus !== "available";
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[10px] border border-line bg-white transition-shadow hover:shadow-md" data-testid="property-card">
      <div className="relative">
        <Photo image={p.coverImage} alt={p.title} width={640} />
        <span className="absolute left-3 top-3 flex gap-1.5">
          <Badge tone={p.purpose === "rent" ? "blue" : "green"}>{PURPOSE_LABELS[p.purpose] ?? "For sale"}</Badge>
          {sold && <Badge tone={AVAILABILITY_TONES[p.availabilityStatus]}>{AVAILABILITY_LABELS[p.availabilityStatus]}</Badge>}
        </span>
        {p.imageCount > 1 && <span className="absolute bottom-3 right-3 rounded bg-ink/70 px-2 py-0.5 text-[12px] font-semibold text-white">{p.imageCount} photos</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-brass-text">
          {p.referenceCode} · {PROPERTY_TYPE_LABELS[p.propertyType]}
        </p>
        <h3 className="text-[17px] font-semibold leading-snug">
          {/* The whole card is clickable: the link's ::after covers the card */}
          <Link to={listingPath(p)} className="text-ink no-underline after:absolute after:inset-0 hover:text-primary hover:no-underline">
            {p.title}
          </Link>
        </h3>
        {place && <p className="text-[14px] text-muted">{place}</p>}
        <p className="mt-auto pt-2 text-[19px] font-bold text-primary">{listingPrice(p)}</p>
        <p className="text-[13px] text-ink-soft">{formatFacts(p)}</p>
      </div>
    </article>
  );
}

export function ProjectCard({ project: p }) {
  const place = formatLocation(p.location) || p.location?.city;
  return (
    <article className="relative flex flex-col overflow-hidden rounded-[10px] border border-line bg-white hover:shadow-md sm:flex-row" data-testid="project-card">
      <div className="relative sm:min-h-[260px] sm:w-[44%] sm:shrink-0">
        <Photo image={p.coverImage} alt={p.projectName} width={640} className="sm:absolute sm:inset-0 sm:h-full sm:aspect-auto!" />
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone={PROJECT_STATUS_TONES[p.status]}>{PROJECT_STATUS_LABELS[p.status]}</Badge>
          {p.installmentAvailable && <Badge tone="brass">Installments</Badge>}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-5">
        <h3 className="text-[19px] font-bold leading-snug">
          <Link to={`/projects/${p.slug}`} className="text-ink no-underline after:absolute after:inset-0 hover:text-primary hover:no-underline">
            {p.projectName}
          </Link>
        </h3>
        <p className="text-[14px] text-muted">{[PROJECT_TYPE_LABELS[p.projectType], place].filter(Boolean).join(" · ")}</p>
        {p.units?.total > 0 && (
          <p className="mt-2 text-[14px] font-semibold text-ink-soft">
            {p.units.available} of {p.units.total} units available
          </p>
        )}
        <p className="mt-auto pt-2 text-[13px] text-muted">{p.units?.fromPrice > 0 ? "Units from" : p.startingPrice > 0 ? "Starting from" : ""}</p>
        <p className="text-[19px] font-bold text-primary">
          {p.priceOnRequest ? "Price on request" : p.units?.fromPrice > 0 ? formatPKR(p.units.fromPrice) : p.startingPrice > 0 ? formatPKR(p.startingPrice) : "Price on request"}
        </p>
        <span className="mt-1 text-[14px] font-semibold text-primary">View units →</span>
      </div>
    </article>
  );
}

export function UnitCard({ unit: u }) {
  const facts = [formatSize(u.area), floorLabel(u.floor), u.bedrooms ? `${u.bedrooms} beds` : null].filter((x) => x && x !== "—");
  return (
    <article className="relative flex flex-col overflow-hidden rounded-[10px] border border-line bg-white hover:shadow-md" data-testid="unit-card">
      <div className="relative">
        <Photo image={u.coverImage} alt={u.title || unitName(u)} width={480} />
        <span className="absolute left-3 top-3">
          <Badge tone={AVAILABILITY_TONES[u.availabilityStatus]}>{AVAILABILITY_LABELS[u.availabilityStatus]}</Badge>
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-brass-text">{u.referenceCode}</p>
        <h3 className="font-semibold">
          <Link to={`/units/${u.slug}`} className="text-ink no-underline after:absolute after:inset-0 hover:text-primary hover:no-underline">
            {unitName(u)}
          </Link>
        </h3>
        <p className="text-[13px] text-muted">{facts.join(" · ")}</p>
        <p className="mt-auto pt-1.5 font-bold text-primary">{formatUnitPrice(u)}</p>
      </div>
    </article>
  );
}

export function AgentCard({ agent: a, compact = false }) {
  const wa = whatsappLink(a.whatsappNumber, `Hi ${a.name}, I found you on our agency website and need help with a property.`);
  const tel = telLink(a.phone || a.whatsappNumber);
  return (
    <article className="flex flex-col rounded-[10px] border border-line bg-white p-5" data-testid="agent-card">
      <div className="flex items-center gap-4">
        <AgentPhoto agent={a} size={compact ? 56 : 68} />
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold">
            <Link to={`/agents/${a.slug}`} className="text-ink hover:text-primary">
              {a.name}
            </Link>
          </h3>
          <p className="text-[14px] text-muted">{a.designation || "Property agent"}</p>
        </div>
      </div>
      {!compact && a.areasCovered?.length > 0 && <p className="mt-3 text-[14px] text-ink-soft">Covers: {a.areasCovered.slice(0, 4).join(", ")}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {tel ? (
          <a href={tel} className={`${btn.outline} min-h-11 px-3 text-[14px]`}>
            <PhoneIcon /> Call
          </a>
        ) : (
          <Link to={`/agents/${a.slug}`} className={`${btn.outline} min-h-11 px-3 text-[14px]`}>
            Profile
          </Link>
        )}
        {wa ? (
          <a href={wa} target="_blank" rel="noreferrer" className={`${btn.whatsapp} min-h-11 px-3 text-[14px]`}>
            <WhatsAppIcon /> WhatsApp
          </a>
        ) : (
          <Link to={`/agents/${a.slug}`} className={`${btn.primary} min-h-11 px-3 text-[14px]`}>
            View profile
          </Link>
        )}
      </div>
    </article>
  );
}

export function AgentPhoto({ agent, size = 64 }) {
  const initials = agent.name
    ?.split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return agent.avatarUrl ? (
    <img src={agent.avatarUrl.replace("/image/upload/", `/image/upload/c_fill,g_face,w_${size * 2},h_${size * 2},q_auto,f_auto/`)} alt="" className="shrink-0 rounded-full bg-photo object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-primary font-heading font-bold text-white" style={{ width: size, height: size, fontSize: size / 2.8 }} aria-hidden="true">
      {initials}
    </span>
  );
}

export function PortfolioCard({ item, onOpen }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-[10px] border border-line bg-white" data-testid="portfolio-card">
      <button type="button" onClick={onOpen} className="relative block cursor-pointer text-left" aria-label={`View photos of ${item.title}`}>
        <Photo image={item.coverImage} alt={item.title} width={640} />
        {item.hasBeforeAfter && <span className="absolute left-3 top-3 rounded bg-white/95 px-2 py-0.5 text-[12px] font-semibold text-ink">Before / after</span>}
      </button>
      <div className="flex flex-1 flex-col gap-1 p-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-brass-text">{CONSTRUCTION_SERVICE_LABELS[item.serviceType]}</p>
        <h3 className="text-[17px] font-semibold">{item.title}</h3>
        <p className="text-[14px] text-muted">{[formatLocation(item.location, { withCity: true }), item.completionYear, item.plotSize ? formatSize(item.plotSize) : null].filter(Boolean).join(" · ")}</p>
        <p className="mt-auto pt-2 text-[13px] font-semibold text-ink-soft">Built by {item.builtBy}</p>
      </div>
    </article>
  );
}

// Photo gallery: big photo + thumbnails; "View all N photos" opens every photo in a pop-up
export function Gallery({ images = [], title }) {
  const [current, setCurrent] = useState(0);
  const [all, setAll] = useState(false);
  if (!images.length) return <Photo image={null} alt={title} ratio="16 / 10" className="rounded-[10px]" label="Photos coming soon" />;
  const main = images[current] ?? images[0];
  return (
    <div data-testid="gallery">
      <div className="relative overflow-hidden rounded-[10px]">
        <img src={thumbnailUrl(main.url, 1200)} alt={main.caption || `${title} — photo ${current + 1}`} className="block aspect-[16/10] w-full bg-photo object-cover" />
        {images.length > 1 && (
          <button type="button" onClick={() => setAll(true)} className="absolute bottom-3 right-3 inline-flex min-h-11 cursor-pointer items-center rounded-md bg-white/95 px-3.5 text-[14px] font-semibold text-ink shadow">
            View all {images.length} photos
          </button>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-2.5 grid grid-cols-4 gap-2.5 sm:grid-cols-5">
          {images.slice(0, 5).map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setCurrent(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-pressed={i === current}
              className={`cursor-pointer overflow-hidden rounded-md border-2 ${i === current ? "border-primary" : "border-transparent"} ${i === 4 ? "hidden sm:block" : ""}`}
            >
              <img src={thumbnailUrl(img.url, 240)} alt="" className="block aspect-[4/3] w-full bg-photo object-cover" />
            </button>
          ))}
        </div>
      )}
      <Modal open={all} title={`${title} — ${images.length} photos`} onClose={() => setAll(false)} width="max-w-4xl">
        <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto">
          {images.map((img, i) => (
            <figure key={img.url}>
              <img src={thumbnailUrl(img.url, 1200)} alt={img.caption || `${title} — photo ${i + 1}`} loading="lazy" className="block w-full rounded-md bg-photo object-cover" />
              {(img.caption || img.label) && <figcaption className="mt-1 text-[13px] text-muted">{img.caption || img.label}</figcaption>}
            </figure>
          ))}
        </div>
      </Modal>
    </div>
  );
}
