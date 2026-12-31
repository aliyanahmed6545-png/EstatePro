import { useId } from "react";
import { Link, useSearchParams } from "react-router";
import { thumbnailUrl } from "../../utils/property.js";

// Module 1 — small shared pieces of the public website.

export const Wrap = ({ children, className = "", as: Tag = "div", ...rest }) => (
  <Tag className={`mx-auto w-full max-w-[1200px] px-4 sm:px-8 ${className}`} {...rest}>
    {children}
  </Tag>
);

export const btn = {
  primary: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-white no-underline hover:bg-primary-dark hover:text-white hover:no-underline",
  whatsapp: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-whatsapp px-5 font-semibold text-white no-underline hover:bg-[#0f6a39] hover:text-white hover:no-underline",
  outline: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-btn-line bg-white px-5 font-semibold text-ink no-underline hover:bg-subtle hover:text-ink hover:no-underline",
  brass: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-brass px-5 font-semibold text-ink no-underline hover:bg-[#b8924c] hover:text-ink hover:no-underline",
  ghostDark: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-[#6F8F82] px-5 font-semibold text-white no-underline hover:bg-white/10 hover:text-white hover:no-underline",
};

export const WhatsAppIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M21 11.5a8.4 8.4 0 0 1-9 8.5 8.5 8.5 0 0 1-4-1L3 20l1.1-4.1A8.5 8.5 0 1 1 21 11.5Z" />
  </svg>
);
export const PhoneIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
  </svg>
);

export function SectionHeader({ title, subtitle, action, as: H = "h2", id }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <H id={id} className="text-[26px] font-bold leading-tight sm:text-[32px]">
          {title}
        </H>
        {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">/</span>}
            {item.to ? (
              <Link to={item.to} className="text-muted hover:text-primary">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink-soft">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// A photo, or a neutral placeholder when the listing has none
export function Photo({ image, alt, width = 640, className = "", ratio = "4 / 3", label = "No photo yet" }) {
  return image?.url ? (
    <img src={thumbnailUrl(image.url, width)} alt={alt} loading="lazy" className={`block w-full bg-photo object-cover ${className}`} style={{ aspectRatio: ratio }} />
  ) : (
    <div className={`flex w-full items-center justify-center bg-photo text-[13px] text-muted ${className}`} style={{ aspectRatio: ratio }} role="img" aria-label={alt}>
      {label}
    </div>
  );
}

// ---- Loading / error / empty states ----
export const Skeleton = ({ className = "" }) => <div className={`animate-pulse rounded-md bg-[#E7E3DA] ${className}`} aria-hidden="true" />;

export function CardGridSkeleton({ count = 6, cols = "sm:grid-cols-2 lg:grid-cols-3" }) {
  return (
    <div className={`grid grid-cols-1 gap-6 ${cols}`} role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[10px] border border-line bg-white">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="flex flex-col gap-2.5 p-5">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <Wrap className="py-8" role="status" aria-label="Loading">
      <Skeleton className="mb-6 h-4 w-60" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-4">
          <Skeleton className="aspect-[16/10] w-full" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    </Wrap>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-[10px] border border-line bg-white p-6 text-center">
      <p className="font-semibold text-error">{message || "Something went wrong."}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${btn.outline} mt-4 cursor-pointer`}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="rounded-[10px] border border-dashed border-btn-line bg-white p-8 text-center">
      <p className="text-[17px] font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1.5 max-w-md text-muted">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

// Page numbers stored in the URL (?page=2), so Back/Forward and shared links keep the page
export function Pagination({ pagination, label = "results" }) {
  const [params, setParams] = useSearchParams();
  if (!pagination || pagination.totalPages <= 1) {
    return pagination?.total ? <p className="mt-6 text-[13px] text-muted">Showing all {pagination.total} {label}</p> : null;
  }
  const { page, totalPages, total, limit } = pagination;
  const go = (n) => {
    const next = new URLSearchParams(params);
    n > 1 ? next.set("page", String(n)) : next.delete("page");
    setParams(next);
    window.scrollTo({ top: 0 });
  };
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1);
  const cls = "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border px-3 text-sm font-semibold disabled:cursor-default disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-muted">
        Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={`${cls} border-line bg-white`} disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page">
          ‹
        </button>
        {pages.map((n, i) => (
          <span key={n} className="flex gap-1.5">
            {i > 0 && n - pages[i - 1] > 1 && <span className="self-center px-1 text-muted">…</span>}
            <button type="button" className={`${cls} ${n === page ? "border-primary bg-primary text-white" : "border-line bg-white"}`} aria-current={n === page ? "page" : undefined} onClick={() => go(n)}>
              {n}
            </button>
          </span>
        ))}
        <button type="button" className={`${cls} border-line bg-white`} disabled={page >= totalPages} onClick={() => go(page + 1)} aria-label="Next page">
          ›
        </button>
      </div>
    </nav>
  );
}

// Key facts row: [["Type", "House"], ["Area", "5 Marla"]] — empty values are skipped
export function FactGrid({ facts, testId }) {
  const shown = facts.filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== "—");
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-[10px] border border-line bg-white p-5 sm:grid-cols-3" data-testid={testId}>
      {shown.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[12px] font-medium uppercase tracking-[0.05em] text-muted">{label}</dt>
          <dd className="mt-0.5 break-words font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// A labelled dropdown for filters. The <label> points at the <select> with htmlFor/id (not wrapped around it),
// so a screen reader announces just "City", not "City All cities Taxila Rawalpindi…".
// options: ["Taxila", …] or [{ value, label }]; placeholder = the "any" choice (value "")
export function FilterSelect({ label, value, onChange, options, placeholder, disabled, className = "", selectClassName = "" }) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>
      <select
        id={id}
        className={`min-h-11 w-full rounded-md border border-field bg-white px-3 text-[15px] text-ink disabled:bg-subtle disabled:text-muted ${selectClassName}`}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value ?? o} value={o.value ?? o}>
            {o.label ?? o}
          </option>
        ))}
      </select>
    </div>
  );
}