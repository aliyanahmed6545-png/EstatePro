import { Link } from "react-router";
import useBrand from "../../hooks/useBrand.js";

// The agency's logo + name, from Settings → Agency profile (Module 8).
// No logo uploaded → the default house mark from the design. `dark` = on the green sidebar/panel.
export default function Logo({ dark = false, to = "/", size = "md" }) {
  const { agencyName, logoUrl } = useBrand();
  const box = size === "sm" ? 30 : 34;
  return (
    <Link to={to} className="flex min-w-0 items-center gap-2.5 no-underline hover:no-underline" data-testid="brand">
      {logoUrl ? (
        // White tile behind the logo, so a dark logo stays visible on the green sidebar
        <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-white p-0.5" style={{ width: box, height: box }}>
          <img src={logoUrl} alt="" className="max-h-full max-w-full object-contain" />
        </span>
      ) : (
        <svg width={box} height={box} viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
          <rect width="34" height="34" rx="6" fill={dark ? "#14503E" : "#0E3B2E"} />
          <path d="M9 16.5 17 10l8 6.5V25h-5.5v-5h-5v5H9z" fill="none" stroke="#C9A45C" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      )}
      <span
        className={`truncate font-heading font-bold tracking-[-0.01em] ${size === "sm" ? "text-[19px]" : "text-[22px]"} ${dark ? "text-white" : "text-ink"}`}
        title={agencyName}
      >
        {agencyName}
      </span>
    </Link>
  );
}
