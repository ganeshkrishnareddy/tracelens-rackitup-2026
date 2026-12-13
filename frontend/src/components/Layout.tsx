import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Activity,
  Beaker,
  ChevronDown,
  Database,
  FileText,
  LayoutDashboard,
  Menu,
  Radar,
  Settings,
  ShieldAlert,
  Siren,
  X,
} from "lucide-react";
import { Wordmark } from "./Brand";
import { Badge, cn } from "./ui";
import { useApp } from "../context/AppContext";

const NAV = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/app/data", label: "Data Lab", icon: Database },
  { to: "/app/detection", label: "Detection", icon: Radar },
  { to: "/app/investigations", label: "Investigations", icon: ShieldAlert },
  { to: "/app/escalations", label: "Escalations", icon: Siren },
  { to: "/app/reports", label: "Reports", icon: FileText },
  { to: "/app/experiments", label: "Experiments", icon: Beaker },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

const TITLES: Record<string, string> = {
  "/app": "Overview",
  "/app/data": "Data Lab",
  "/app/detection": "Detection",
  "/app/findings": "Findings",
  "/app/investigations": "Investigations",
  "/app/escalations": "Escalations",
  "/app/reports": "Reports",
  "/app/experiments": "Experiments",
  "/app/settings": "Settings",
};

function pageTitle(pathname: string): string {
  if (/^\/app\/findings\/[^/]+$/.test(pathname)) return "Investigation workspace";
  if (pathname.startsWith("/app/findings")) return "Findings";
  return TITLES[pathname] ?? "TraceLens";
}

export function AppLayout() {
  const { datasets, selectedId, selectDataset, health } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-100 px-5">
          <NavLink to="/" aria-label="TraceLens home">
            <Wordmark subtitle />
          </NavLink>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  isActive
                    ? "bg-accent-light text-accent-dark"
                    : "text-slate-600 hover:bg-slate-50 hover:text-ink",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon className={cn("h-4 w-4", isActive ? "text-accent" : "text-slate-400 group-hover:text-slate-600")} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-100 p-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Guided demo</span>
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  health?.status === "ok" ? "bg-emerald-500" : health ? "bg-amber-500" : "bg-slate-300",
                )}
                title={health?.status === "ok" ? "API and database reachable" : "API status unknown"}
              />
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              No account needed. All records stay in this deployment.
            </p>
          </div>
          <p className="mt-3 px-1 text-[10px] text-slate-400">
            TraceLens v1.0 · Team Provision
          </p>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white p-4 shadow-lift">
            <div className="mb-4 flex items-center justify-between">
              <Wordmark subtitle />
              <button type="button" className="rounded-md p-1 text-slate-500 hover:bg-slate-100" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1" aria-label="Mobile navigation">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                      isActive ? "bg-accent-light text-accent-dark" : "text-slate-600 hover:bg-slate-50",
                    )
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-ink">{pageTitle(location.pathname)}</p>
              <p className="hidden truncate text-[11px] text-slate-400 sm:block">Explainable anomaly investigation</p>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <div className="relative hidden sm:block">
                <select
                  aria-label="Selected dataset"
                  className="h-9 max-w-[240px] appearance-none rounded-lg border border-slate-300 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 shadow-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  value={selectedId ?? ""}
                  onChange={(event) => selectDataset(event.target.value || null)}
                >
                  <option value="">No dataset selected</option>
                  {datasets.map((dataset) => (
                    <option key={dataset.id} value={dataset.id}>
                      {dataset.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
              <Badge tone="teal">
                <Activity className="h-3 w-3" />
                Demo mode
              </Badge>
              <a href="/" className="hidden text-xs font-medium text-slate-500 hover:text-ink sm:block">
                Landing page
              </a>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
        <footer className="mx-auto flex w-full max-w-[1400px] flex-col gap-1 px-4 pb-8 text-[11px] text-slate-400 sm:flex-row sm:justify-between sm:px-6">
          <span>TraceLens · Challenge 02, Rack It Up 2026 · Team Provision</span>
          <span>Anomalies are hypotheses. Confirm them with evidence.</span>
        </footer>
      </div>
    </div>
  );
}
