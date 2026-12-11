import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { maintenanceActivityProgress } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { card, th, td } from "@/lib/ui";

export const dynamic = "force-dynamic";

const UNASSIGNED = "Sin asignar";

export default async function MaintenanceWorkloadPage() {
  const projects = await prisma.maintenanceProject.findMany({
    include: { activities: { orderBy: { order: "asc" } } },
    orderBy: [{ year: "desc" }, { code: "asc" }],
  });

  const now = new Date();

  type Row = {
    project: (typeof projects)[number];
    activity: (typeof projects)[number]["activities"][number];
    progress: number;
    overdue: boolean;
  };

  const rowsByOwner = new Map<string, Row[]>();

  for (const project of projects) {
    for (const activity of project.activities) {
      const owner = activity.owner?.trim() || project.owner?.trim() || UNASSIGNED;
      const progress = maintenanceActivityProgress(activity, now);
      const overdue = !activity.actualEnd && !!activity.plannedEnd && now >= activity.plannedEnd;
      const list = rowsByOwner.get(owner) ?? [];
      list.push({ project, activity, progress, overdue });
      rowsByOwner.set(owner, list);
    }
  }

  const summary = Array.from(rowsByOwner.entries())
    .map(([owner, rows]) => {
      const total = rows.length;
      const completadas = rows.filter((r) => r.progress === 100).length;
      const enProgreso = rows.filter((r) => r.activity.actualStart && r.progress < 100).length;
      const noIniciadas = rows.filter((r) => !r.activity.actualStart).length;
      const atrasadas = rows.filter((r) => r.overdue).length;
      return { owner, rows, total, completadas, enProgreso, noIniciadas, atrasadas };
    })
    .sort((a, b) => b.total - a.total);

  const maxTotal = Math.max(...summary.map((s) => s.total), 1);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h1 className="text-xl font-semibold bg-gradient-to-r from-fuchsia-700 to-teal-700 bg-clip-text text-transparent">
        Carga de Trabajo · Mantenimiento
      </h1>
      <p className="text-sm text-slate-500">
        Tareas (actividades del cronograma) agrupadas por encargado, en todos los proyectos de mantenimiento.
      </p>

      <div className={card}>
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className={th}>Encargado</th>
              <th className={th}>Carga</th>
              <th className={th}>Total tareas</th>
              <th className={th}>Completadas</th>
              <th className={th}>En progreso</th>
              <th className={th}>No iniciadas</th>
              <th className={th}>Atrasadas</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {summary.map((s) => (
              <tr key={s.owner} className="border-b border-slate-100 last:border-0 align-top">
                <td className={td + " font-medium text-slate-800"}>
                  {s.owner === UNASSIGNED ? (
                    <span className="text-slate-400 italic">{UNASSIGNED}</span>
                  ) : (
                    s.owner
                  )}
                </td>
                <td className={td + " min-w-[120px]"}>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-fuchsia-500"
                      style={{ width: `${(s.total / maxTotal) * 100}%` }}
                    />
                  </div>
                </td>
                <td className={td + " font-semibold"}>{s.total}</td>
                <td className={td + " text-emerald-700"}>{s.completadas}</td>
                <td className={td + " text-blue-700"}>{s.enProgreso}</td>
                <td className={td + " text-slate-400"}>{s.noIniciadas}</td>
                <td className={td + (s.atrasadas > 0 ? " text-rose-600 font-semibold" : " text-slate-400")}>
                  {s.atrasadas}
                </td>
                <td className={td}>
                  <details>
                    <summary className="cursor-pointer list-none text-xs text-teal-700">Ver tareas</summary>
                    <table className="w-full mt-2 text-xs">
                      <thead>
                        <tr className="border-b">
                          <th className={th}>Proyecto</th>
                          <th className={th}>Tarea</th>
                          <th className={th}>Plan fin</th>
                          <th className={th}>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.rows
                          .slice()
                          .sort((a, b) => b.progress - a.progress)
                          .map((r) => (
                            <tr key={r.activity.id} className="border-b last:border-0">
                              <td className={td}>
                                <Link
                                  href={`/maintenance/${encodeURIComponent(r.project.code)}`}
                                  className="text-teal-700 hover:underline"
                                >
                                  {r.project.projectName}
                                </Link>
                              </td>
                              <td className={td}>{r.activity.name}</td>
                              <td className={td}>{formatDate(r.activity.plannedEnd)}</td>
                              <td className={td}>
                                {r.progress === 100 ? (
                                  <span className="text-emerald-700">Completada</span>
                                ) : r.overdue ? (
                                  <span className="text-rose-600 font-semibold">Atrasada</span>
                                ) : r.activity.actualStart ? (
                                  <span className="text-blue-700">En progreso ({r.progress}%)</span>
                                ) : (
                                  <span className="text-slate-400">No iniciada</span>
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </details>
                </td>
              </tr>
            ))}
            {summary.length === 0 && (
              <tr>
                <td className={td} colSpan={8}>
                  Sin actividades registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
