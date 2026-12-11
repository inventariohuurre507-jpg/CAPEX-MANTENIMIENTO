import Link from "next/link";

const CARDS = [
  {
    href: "/capex",
    title: "Proyectos CAPEX",
    desc: "Cronograma (Gantt), fases, actividades por CAPEX Code.",
    gradient: "from-indigo-500 to-indigo-700",
    icon: (
      <path d="M3 3v18h18M7 14l3-4 3 3 5-7" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  {
    href: "/maintenance",
    title: "Mejoras de Mantenimiento",
    desc: "Cronograma y costos de proveedor por proyecto de mantenimiento.",
    gradient: "from-teal-500 to-teal-700",
    icon: (
      <path d="M14.7 6.3a4 4 0 1 1-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 1 1 5.4-5.4l-3-3z" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  {
    href: "/dashboard",
    title: "Dashboard CAPEX",
    desc: "Resumen ejecutivo: budget, avance, payback, ahorro.",
    gradient: "from-violet-500 to-violet-700",
    icon: (
      <path d="M4 19V9m6 10V5m6 14v-7" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  {
    href: "/dashboard/maintenance",
    title: "Dashboard Mantenimiento",
    desc: "Resumen ejecutivo de proyectos de mejora de mantenimiento.",
    gradient: "from-fuchsia-500 to-fuchsia-700",
    icon: (
      <path d="M4 19V9m6 10V5m6 14v-7" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
];

export default function Home() {
  return (
    <div className="max-w-3xl mx-auto py-10">
      <h1 className="text-2xl font-semibold mb-1 bg-gradient-to-r from-indigo-700 to-violet-700 bg-clip-text text-transparent">
        CAPEX &amp; Mantenimiento
      </h1>
      <p className="text-slate-500 mb-8">Seguimiento de proyectos, cronograma y capital.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CARDS.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="group block rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-slate-300 transition"
          >
            <div
              className={`w-10 h-10 rounded-lg bg-gradient-to-br ${c.gradient} flex items-center justify-center shadow-sm mb-3`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5">
                {c.icon}
              </svg>
            </div>
            <div className="font-semibold text-slate-800 group-hover:text-slate-900">{c.title}</div>
            <div className="text-sm text-slate-500 mt-1">{c.desc}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
