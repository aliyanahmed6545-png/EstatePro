import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import useAuth from "../hooks/useAuth.js";
import Logo from "../components/ui/Logo.jsx";
import usePageMeta from "../hooks/usePageMeta.js";
import { initial, roleLabel } from "../utils/format.js";
import { avatarUrl } from "../utils/agent.js";

// Sidebar menus from the design. Items without `to` belong to later modules and are
// shown greyed out with "Soon", so the final structure is visible from the start.
const MENUS = {
  admin: [
    { items: [{ label: "Dashboard", to: "/admin", end: true }] },
    { heading: "Listings", items: [{ label: "Properties", to: "/admin/properties" }, { label: "Plots", to: "/admin/plots" }, { label: "Projects & units", to: "/admin/projects" }] },
    {
      heading: "Customers",
      items: [
        { label: "Leads", to: "/admin/leads", end: true },
        { label: "Listing requests", to: "/admin/leads/requests" },
        { label: "Construction inquiries", to: "/admin/leads/construction" },
        { label: "Appointments", to: "/admin/appointments" },
      ],
    },
    { heading: "Construction", items: [{ label: "Portfolio", to: "/admin/portfolio" }] },
    {
      heading: "Agency",
      items: [
        { label: "Agents", to: "/admin/agents" },
        { label: "Admins", to: "/admin/admins" },
        { label: "Reports", to: "/admin/reports" },
        { label: "Testimonials", to: "/admin/testimonials" },
        { label: "Settings", to: "/admin/settings", end: true },
        { label: "Locations", to: "/admin/settings/locations" },
        { label: "Activity log", to: "/admin/activity" },
        { label: "My profile", to: "/admin/profile" },
      ],
    },
  ],
  agent: [
    {
      items: [
        { label: "My dashboard", to: "/agent", end: true },
        { label: "My properties", to: "/agent/properties" },
        { label: "My plots", to: "/agent/plots" },
        { label: "My project units", to: "/agent/units" },
        { label: "My leads", to: "/agent/leads" },
        { label: "My appointments", to: "/agent/appointments" },
        { label: "My profile", to: "/agent/profile" },
      ],
    },
  ],
};

const itemClass = "flex min-h-11 items-center justify-between gap-2.5 rounded-md px-3 text-sm";

function SidebarNav({ role }) {
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-1">
      {MENUS[role].map((section, index) => (
        <div key={section.heading ?? index} className="flex flex-col gap-1">
          {section.heading && (
            <p className="mx-3 mb-1 mt-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-side-label">
              {section.heading}
            </p>
          )}
          {section.items.map((item) =>
            item.to ? (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `${itemClass} no-underline hover:no-underline ${
                    isActive
                      ? "bg-primary-soft font-semibold text-white"
                      : "text-side-text hover:bg-white/5 hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ) : (
              <span key={item.label} aria-disabled="true" className={`${itemClass} cursor-default text-side-text/45`}>
                {item.label}
                <span className="text-[10px] font-semibold uppercase tracking-wider text-side-label/70">Soon</span>
              </span>
            )
          )}
        </div>
      ))}
    </nav>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  usePageMeta("Staff dashboard");
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Close the mobile menu after moving to another page
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate("/staff/login", { replace: true });
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-1 px-3.5 py-5">
      <div className="hidden px-2.5 pb-5 pt-1 lg:block">
        <Logo dark size="sm" to={user.role === "admin" ? "/admin" : "/agent"} />
      </div>
      {/* Only the menu scrolls, so the user box and Log out stay visible on short screens */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <SidebarNav role={user.role} />
      </div>
      <div className="mt-3 flex items-center gap-2.5 border-t border-side-line px-2.5 pt-4">
        {user.avatar?.url ? (
          <img src={avatarUrl(user.avatar.url, 68)} alt="" className="size-[34px] shrink-0 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-brass font-bold text-ink"
          >
            {initial(user.name)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-white">{user.name}</p>
          <p className="text-xs text-side-muted">{roleLabel(user.role)}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="min-h-11 cursor-pointer rounded-md px-2 text-xs text-side-text hover:bg-white/5 hover:text-white disabled:opacity-60"
        >
          {loggingOut ? "Logging out…" : "Log out"}
        </button>
      </div>
      {/* The software's own name; the agency's name and logo (from Settings) are at the top */}
      <p className="px-2.5 pt-2 text-[11px] text-side-label">Powered by EstatePro</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-dash text-sm text-ink lg:flex">
      {/* Mobile / tablet top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-primary-dark px-4 py-2 lg:hidden">
        <Logo dark size="sm" to={user.role === "admin" ? "/admin" : "/agent"} />
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="dashboard-sidebar"
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-semibold text-white hover:bg-white/10"
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </header>

      {/* Sidebar: always visible on large screens, a drop-down panel on small ones */}
      <aside
        id="dashboard-sidebar"
        className={`${menuOpen ? "block" : "hidden"} bg-primary-dark lg:sticky lg:top-0 lg:block lg:h-screen lg:w-[260px] lg:shrink-0`}
      >
        {sidebar}
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-10 pt-6 sm:px-8">
        <Outlet />
      </main>
    </div>
  );
}
