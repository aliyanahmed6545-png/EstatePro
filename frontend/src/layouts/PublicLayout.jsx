import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import Logo from "../components/ui/Logo.jsx";
import useBrand from "../hooks/useBrand.js";
import { Wrap, btn, PhoneIcon, WhatsAppIcon } from "../components/public/PublicUI.jsx";
import { whatsappLink, telLink, displayPhone } from "../utils/contact.js";

// Module 1 — the frame around every public page: contact bar, header navigation, footer.
// Everything agency-specific (name, phone, WhatsApp, address, social links) comes from Settings (useBrand).

export const NAV = [
  { to: "/properties?purpose=sale", label: "Buy", match: (p, s) => p === "/properties" && s.get("purpose") !== "rent" },
  { to: "/properties?purpose=rent", label: "Rent", match: (p, s) => p === "/properties" && s.get("purpose") === "rent" },
  { to: "/plots", label: "Plots" },
  { to: "/projects", label: "Projects" },
  { to: "/construction", label: "Construction" },
  { to: "/agents", label: "Agents" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

const SOCIAL = [
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
  ["tiktok", "TikTok"],
  ["linkedin", "LinkedIn"],
  ["x", "X"],
];

function NavItem({ item, onClick, mobile }) {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const path = item.to.split("?")[0];
  const active = item.match ? item.match(pathname, params) : pathname === path || pathname.startsWith(`${path}/`);
  const base = mobile
    ? "flex min-h-12 items-center rounded-md px-3 text-[16px] font-semibold no-underline"
    : "inline-flex min-h-11 items-center rounded-md px-2.5 text-[14px] font-semibold no-underline";
  return (
    <NavLink
      to={item.to}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`${base} ${active ? "bg-subtle text-primary" : "text-ink-soft hover:bg-subtle hover:text-primary"} hover:no-underline`}
    >
      {item.label}
    </NavLink>
  );
}

export default function PublicLayout() {
  const brand = useBrand();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname, search } = useLocation();
  const wa = whatsappLink(brand.whatsappNumber, `Hi ${brand.agencyName}, I have a question about a property.`);
  const tel = telLink(brand.phone);

  // A new page: close the mobile menu and start at the top
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, search]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const socials = SOCIAL.filter(([key]) => brand.socialLinks?.[key]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">
        Skip to content
      </a>

      {/* Top contact bar (hidden on small phones: the header has a Call button) */}
      <div className="hidden bg-primary-dark text-[13px] text-[#B9CCC3] sm:block">
        <Wrap className="flex min-h-10 items-center justify-between gap-4">
          <span className="truncate">{[brand.address, brand.city].filter(Boolean).join(", ") || brand.agencyName} · Mon–Sat, 10am–7pm</span>
          <span className="flex shrink-0 items-center gap-5">
            {tel && (
              <a href={tel} className="inline-flex min-h-10 items-center gap-1.5 text-[#E6EEEA] no-underline hover:text-white">
                <PhoneIcon /> {displayPhone(brand.phone)}
              </a>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-[#E6EEEA] no-underline hover:text-white">
                <WhatsAppIcon /> WhatsApp
              </a>
            )}
          </span>
        </Wrap>
      </div>

      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <Wrap className="flex min-h-[68px] items-center justify-between gap-3">
          <Logo to="/" />
          <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
            {NAV.map((item) => (
              <NavItem key={item.label} item={item} />
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/staff/login" className="hidden min-h-11 items-center px-2 text-[14px] text-muted no-underline hover:text-primary md:inline-flex">
              Staff login
            </Link>
            {tel && (
              <a href={tel} className={`${btn.primary} min-h-11 px-3.5 text-[14px] sm:px-4`} aria-label={`Call now ${displayPhone(brand.phone)}`}>
                <PhoneIcon /> <span className="hidden sm:inline">Call now</span>
              </a>
            )}
            <button
              type="button"
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md border border-line text-ink xl:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                {menuOpen ? <path d="M18 6 6 18M6 6l12 12" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
              </svg>
            </button>
          </div>
        </Wrap>
        {menuOpen && (
          <nav id="mobile-menu" aria-label="Main" className="border-t border-line bg-white xl:hidden">
            <Wrap className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-2">
              {NAV.map((item) => (
                <NavItem key={item.label} item={item} mobile onClick={() => setMenuOpen(false)} />
              ))}
              <Link to="/sell" className="flex min-h-12 items-center rounded-md px-3 text-[16px] font-semibold text-ink-soft no-underline hover:bg-subtle">
                Sell or rent your property
              </Link>
              <Link to="/staff/login" className="flex min-h-12 items-center rounded-md px-3 text-[16px] text-muted no-underline hover:bg-subtle">
                Staff login
              </Link>
            </Wrap>
          </nav>
        )}
      </header>

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-primary-dark text-[14px] text-[#B9CCC3]">
        <Wrap className="grid grid-cols-1 gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div className="min-w-0">
            <p className="font-heading text-[20px] font-bold text-white">{brand.agencyName}</p>
            <p className="mt-3 max-w-sm leading-relaxed">{brand.description || "Houses, plots, shops and project units, with honest advice from local agents."}</p>
            {socials.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
                {socials.map(([key, label]) => (
                  <li key={key}>
                    <a href={brand.socialLinks[key]} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-[#E6EEEA] hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <FooterColumn
            title="Browse"
            links={[
              ["/properties?purpose=sale", "Properties for sale"],
              ["/properties?purpose=rent", "Properties for rent"],
              ["/plots", "Plots"],
              ["/projects", "Projects"],
              ["/construction", "Construction"],
            ]}
          />
          <FooterColumn
            title="Agency"
            links={[
              ["/about", "About us"],
              ["/agents", "Our agents"],
              ["/sell", "Sell or rent your property"],
              ["/contact", "Contact"],
              ["/privacy", "Privacy policy"],
            ]}
          />
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-brass">Office</p>
            <address className="mt-3 flex flex-col gap-1 not-italic">
              {brand.address && <span>{brand.address}</span>}
              {brand.city && <span>{brand.city}</span>}
              {tel && (
                <a href={tel} className="inline-flex min-h-11 items-center text-[#E6EEEA] hover:text-white">
                  {displayPhone(brand.phone)}
                </a>
              )}
              {brand.email && (
                <a href={`mailto:${brand.email}`} className="inline-flex min-h-11 items-center break-all text-[#E6EEEA] hover:text-white">
                  {brand.email}
                </a>
              )}
            </address>
          </div>
        </Wrap>
        <div className="border-t border-white/10">
          <Wrap className="flex flex-wrap items-center justify-between gap-3 py-4 text-[13px]">
            <span>
              © {new Date().getFullYear()} {brand.agencyName}
            </span>
            <Link to="/staff/login" className="inline-flex min-h-11 items-center text-[#B9CCC3] hover:text-white">
              Staff login
            </Link>
          </Wrap>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, links }) {
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-brass">{title}</p>
      <ul className="mt-2">
        {links.map(([to, label]) => (
          <li key={to}>
            <Link to={to} className="inline-flex min-h-11 items-center text-[#E6EEEA] hover:text-white">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
