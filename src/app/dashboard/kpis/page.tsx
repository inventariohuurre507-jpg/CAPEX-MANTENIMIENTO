import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  plannedEndWeek,
  actualEndWeek,
  weekToDate,
  capitalTotals,
  advanceDelayDays,
  maintenancePlannedEnd,
  maintenanceActualEnd,
  maintenanceWorstDelay,
} from "@/lib/calc";
import { delayStats, average, topByDelay, foreignMarkupPct } from "@/lib/kpi";
import { formatUsd, formatPct, formatDate } from "@/lib/format";
import { card, th, td } from "@/lib/ui";
import { DelayBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

function StatTile({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent: string;
}) {
  return (
    <div className={card}>
      <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{label}</div>
      <div className={`text-2xl font-semibold mt-1 ${accent}`}>{value}</div>
      {sub && <div className="text-xs text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );
}

export default async function KpiDashboardPage() {
  const [capexProjects, maintenanceProjects] = await Promise.all([
    prisma.capexProject.findMany({
      include: { activities: true, capitalEntries: true },
      orderBy: [{ capexYear: "desc" }, { capexCode: "asc" }],
    }),
    prisma.maintenanceProject.findMany({
      include: { activities: true, providers: true },
      orderBy: [{ year: "desc" }, { code: "asc" }],
    }),
  ]);

  const capexRows = capexProjects.map((p) => {
    const plannedWeek = plannedEndWeek(p.activities);
    const actualWeek = actualEndWeek(p.activities);
    const plannedEnd = plannedWeek != null ? weekToDate(p.capexYear, plannedWeek) : null;
    const actualEnd = actualWeek != null ? weekToDate(p.capexYear, actualWeek) : null;
    const { budgetUsd, executionPct } = capitalTotals(p.capitalEntries);
    return {
      project: p,
      plannedEnd,
      actualEnd,
      delayDays: advanceDelayDays(plannedEnd, actualEnd),
      budgetUsd,
      executionPct,
    };
  });

  const maintenanceRows = maintenanceProjects.map((p) => {
    const plannedEnd = maintenancePlannedEnd(p.activities);
    const actualEnd = maintenanceActualEnd(p.activities);
    const actualCostTotal = p.providers.reduce((s, pr) => s + Number(pr.actualCost), 0);
    return {
      project: p,
      plannedEnd,
      actualEnd,
      delayDays: maintenanceWorstDelay(p.activities),
      actualCostTotal,
    };
  });

  const capexDelay = delayStats(capexRows);
  const capexAvgExecution = average(capexRows.filter((r) => r.budgetUsd > 0).map((r) => r.executionPct));
  const topCapexDelayed = topByDelay(capexRows, 5);

  const maintenanceDelay = delayStats(maintenanceRows);
  const maintenanceMarkup = foreignMarkupPct(
    maintenanceProjects.flatMap((p) =>
      p.providers.map((pr) => ({
        actualCost: Number(pr.actualCost),
        isForeignManufacture: pr.isForeignManufacture,
        localEquivalentCost: pr.localEquivalentCost != null ? Number(pr.localEquivalentCost) : null,
      }))
    )
  );
  const topMaintenanceDelayed = topByDelay(maintenanceRows, 5);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h1 className="text-xl font-semibold bg-gradient-to-r from-amber-600 to-rose-600 bg-clip-text text-transparent">
        Dashboard Ejecutivo · KPIs de Atrasos
      </h1>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-500">CAPEX</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatTile
            label="Atraso promedio"
            value={capexDelay.avgDelayWhenLate != null ? `${capexDelay.avgDelayWhenLate.toFixed(0)}d` : "—"}
            sub={`${capexDelay.delayedCount} de ${capexDelay.knownCount} proyectos con fecha real`}
            accent="text-rose-600"
          />
          <StatTile
            label="% proyectos atrasados"
            value={formatPct(capexDelay.pctDelayed)}
            accent="text-amber-600"
          />
          <StatTile
            label="Ejecución de presupuesto promedio"
            value={formatPct(capexAvgExecution)}
            sub="Actual / Budget, promedio por proyecto"
            accent="text-indigo-600"
          />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-500">Mantenimiento</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatTile
            label="Atraso promedio"
            value={
              maintenanceDelay.avgDelayWhenLate != null ? `${maintenanceDelay.avgDelayWhenLate.toFixed(0)}d` : "—"
            }
            sub={`${maintenanceDelay.delayedCount} de ${maintenanceDelay.knownCount} proyectos con fecha real`}
            accent="text-rose-600"
          />
          <StatTile
            label="% proyectos atrasados"
            value={formatPct(maintenanceDelay.pctDelayed)}
            accent="text-amber-600"
          />
          <StatTile
            label="Sobrecosto por importación"
            value={formatPct(maintenanceMarkup)}
            sub="Costo real vs. equivalente local, proveedores extranjeros"
            accent="text-teal-600"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={card}>
          <h3 className="font-semibold text-slate-800 mb-2">Top 5 CAPEX más atrasados</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={th}>Proyecto</th>
                  <th className={th}>Fin plan</th>
                  <th className={th}>Fin real</th>
                  <th className={th}>Atraso</th>
                  <th className={th}>Ejec.%</th>
                </tr>
              </thead>
              <tbody>
                {topCapexDelayed.map((r) => (
                  <tr key={r.project.id} className="border-b border-slate-100 last:border-0 hover:bg-indigo-50/40 transition">
                    <td className={td}>
                      <Link
                        href={`/capex/${encodeURIComponent(r.project.capexCode)}`}
                        className="font-medium text-indigo-700 hover:underline"
                      >
                        {r.project.projectName}
                      </Link>
                      <div className="text-[11px] text-slate-400 font-mono">{r.project.capexCode}</div>
                    </td>
                    <td className={td}>{formatDate(r.plannedEnd)}</td>
                    <td className={td}>{formatDate(r.actualEnd)}</td>
                    <td className={td}>
                      <DelayBadge days={r.delayDays} />
                    </td>
                    <td className={td}>{formatPct(r.executionPct)}</td>
                  </tr>
                ))}
                {topCapexDelayed.length === 0 && (
                  <tr>
                    <td className={td} colSpan={5}>
                      Sin proyectos atrasados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className={card}>
          <h3 className="font-semibold text-slate-800 mb-2">Top 5 Mantenimiento más atrasados</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={th}>Proyecto</th>
                  <th className={th}>Fin plan</th>
                  <th className={th}>Fin real</th>
                  <th className={th}>Atraso</th>
                  <th className={th}>Costo proveedor</th>
                </tr>
              </thead>
              <tbody>
                {topMaintenanceDelayed.map((r) => (
                  <tr key={r.project.id} className="border-b border-slate-100 last:border-0 hover:bg-teal-50/40 transition">
                    <td className={td}>
                      <Link
                        href={`/maintenance/${encodeURIComponent(r.project.code)}`}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {r.project.projectName}
                      </Link>
                      <div className="text-[11px] text-slate-400 font-mono">{r.project.code}</div>
                    </td>
                    <td className={td}>{formatDate(r.plannedEnd)}</td>
                    <td className={td}>{formatDate(r.actualEnd)}</td>
                    <td className={td}>
                      <DelayBadge days={r.delayDays} />
                    </td>
                    <td className={td}>{formatUsd(r.actualCostTotal)}</td>
                  </tr>
                ))}
                {topMaintenanceDelayed.length === 0 && (
                  <tr>
                    <td className={td} colSpan={5}>
                      Sin proyectos atrasados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
