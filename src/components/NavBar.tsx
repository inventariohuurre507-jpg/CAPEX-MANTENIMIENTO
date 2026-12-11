"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Inicio", accent: "slate" },
  { href: "/capex", label: "CAPEX", accent: "indigo" },
  { href: "/maintenance", label: "Mantenimiento", accent: "teal" },
  { href: "/dashboard", label: "Dashboard CAPEX", accent: "violet" },
  { href: "/dashboard/maintenance", label: "Dashboard Mantenimiento", accent: "fuchsia" },
  { href: "/dashboard/maintenance/carga", label: "Carga de Trabajo", accent: "fuchsia" },
  { href: "/dashboard/kpis", label: "KPIs de Atrasos", accent: "amber" },
] as const;

const ACTIVE_CLASSES: Record<string, string> = {
  slate: "bg-slate-800 text-white",
  indigo: "bg-indigo-600 text-white",
  teal: "bg-teal-600 text-white",
  violet: "bg-violet-600 text-white",
  fuchsia: "bg-fuchsia-600 text-white",
  amber: "bg-amber-600 text-white",
};

export function NavBar() {
  const pathname = usePathname();

  return (
    <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-20">
      <div className="max-w-7xl mx-auto flex items-center gap-4 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <span className="w-7 h-7 rounded-md bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white text-xs font-bold shadow-sm">
            C
          </span>
          <span className="font-semibold text-slate-800 text-sm hidden sm:inline">
            CAPEX &amp; Mantenimiento
          </span>
        </Link>
        <nav className="flex flex-wrap gap-1.5 text-sm">
          {NAV.map((item) => {
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  "px-3 py-1.5 rounded-md font-medium transition " +
                  (isActive
                    ? ACTIVE_CLASSES[item.accent]
                    : "text-slate-600 hover:bg-slate-100")
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
