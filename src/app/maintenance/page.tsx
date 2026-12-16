import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { createMaintenanceProject } from "./actions";
import { Board } from "./Board";
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL } from "@/lib/constants";
import { input, label, btnTeal, btnGhost, card, th, td } from "@/lib/ui";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function MaintenanceListPage({
  searchParams,
}: {
  searchParams: Promise<{ owner?: string; view?: string; createCodeError?: string }>;
}) {
  const { owner: ownerFilter, view, createCodeError } = await searchParams;
  const isBoard = view === "board";
  const allProjects = await prisma.maintenanceProject.findMany({
    orderBy: [{ year: "desc" }, { code: "asc" }],
  });

  const owners = Array.from(
    new Set(allProjects.map((p) => p.owner?.trim()).filter((o): o is string => !!o))
  ).sort((a, b) => a.localeCompare(b));

  const projects = ownerFilter ? allProjects.filter((p) => p.owner?.trim() === ownerFilter) : allProjects;

  const ownerQuery = ownerFilter ? `&owner=${encodeURIComponent(ownerFilter)}` : "";

  return (
    <div className={(isBoard ? "max-w-6xl" : "max-w-5xl") + " mx-auto space-y-6"}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-semibold text-slate-800">
          <span className="inline-block w-1.5 h-5 rounded-full bg-teal-600 align-middle mr-2" />
          Mejoras de Mantenimiento
        </h1>
        <div className="flex gap-1.5 text-xs">
          <Link
            href={`/maintenance?view=table${ownerQuery}`}
            className={(!isBoard ? btnTeal : btnGhost) + " text-xs"}
          >
            Tabla
          </Link>
          <Link
            href={`/maintenance?view=board${ownerQuery}`}
            className={(isBoard ? btnTeal : btnGhost) + " text-xs"}
          >
            Tablero
          </Link>
        </div>
      </div>

      {owners.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-slate-400 text-xs uppercase tracking-wide mr-1">Encargado</span>
          <Link
            href={`/maintenance?view=${isBoard ? "board" : "table"}`}
            className={
              "px-2.5 py-1 rounded-full text-xs font-medium transition " +
              (!ownerFilter ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")
            }
          >
            Todos
          </Link>
          {owners.map((o) => (
            <Link
              key={o}
              href={`/maintenance?view=${isBoard ? "board" : "table"}&owner=${encodeURIComponent(o)}`}
              className={
                "px-2.5 py-1 rounded-full text-xs font-medium transition " +
                (ownerFilter === o ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")
              }
            >
              {o}
            </Link>
          ))}
        </div>
      )}

      {isBoard ? (
        <Board projects={projects} />
      ) : (
      <div className={card}>
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className={th}>Código</th>
              <th className={th}>Nombre</th>
              <th className={th}>Encargado</th>
              <th className={th}>Año</th>
              <th className={th}>Site</th>
              <th className={th}>Categoría</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-teal-50/40 transition">
                <td className={td}>
                  <Link
                    href={`/maintenance/${encodeURIComponent(p.code)}`}
                    className="font-medium text-teal-700 hover:underline"
                  >
                    {p.code}
                  </Link>
                </td>
                <td className={td}>{p.projectName}</td>
                <td className={td}>{p.owner ?? "—"}</td>
                <td className={td}>{p.year ?? "—"}</td>
                <td className={td}>{p.site ?? "—"}</td>
                <td className={td}>{p.category ?? "—"}</td>
                <td className={td}>
                  <StatusBadge status={p.projectStatus} />
                </td>
              </tr>
            ))}
            {projects.length === 0 && (
              <tr>
                <td className={td} colSpan={7}>
                  {ownerFilter ? `Sin proyectos para "${ownerFilter}".` : "Sin proyectos todavía."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      )}

      <div className={card}>
        <h2 className="font-semibold mb-3 text-slate-800">Nuevo proyecto de mantenimiento</h2>
        {createCodeError && (
          <div className="text-xs text-rose-600 bg-rose-50 rounded p-2 mb-3">
            Ya existe un proyecto de mantenimiento con ese código. Elige otro.
          </div>
        )}
        <form action={createMaintenanceProject} className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className={label}>Código</label>
            <input name="code" required className={input} />
          </div>
          <div className="col-span-2">
            <label className={label}>Nombre del proyecto</label>
            <input name="projectName" required className={input} />
          </div>
          <div>
            <label className={label}>Año</label>
            <input name="year" type="number" className={input} defaultValue={new Date().getFullYear()} />
          </div>
          <div>
            <label className={label}>Site</label>
            <input name="site" className={input} />
          </div>
          <div>
            <label className={label}>Categoría</label>
            <input name="category" className={input} />
          </div>
          <div>
            <label className={label}>Encargado</label>
            <input name="owner" className={input} />
          </div>
          <div>
            <label className={label}>Fecha de culminación</label>
            <input name="targetEndDate" type="date" className={input} />
          </div>
          <div>
            <label className={label}>Status</label>
            <select name="projectStatus" className={input} defaultValue="UPCOMING">
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 md:col-span-4">
            <label className={label}>Comentarios</label>
            <input name="comments" className={input} />
          </div>
          <div className="col-span-2 md:col-span-4">
            <button type="submit" className={btnTeal}>
              Crear proyecto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
