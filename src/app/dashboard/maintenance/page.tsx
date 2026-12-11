import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  maintenanceProgress,
  maintenancePlannedEnd,
  maintenanceActualEnd,
  maintenanceWorstDelay,
} from "@/lib/calc";
import { formatUsd, formatPct, formatDate } from "@/lib/format";
import { card, th, td } from "@/lib/ui";
import { DelayBadge } from "@/components/StatusBadge";
import { ProgressBar } from "@/components/ProgressBar";

export const dynamic = "force-dynamic";

const BLOCKS = [
  { status: "CLOSED", label: "Closed", open: false, dot: "bg-emerald-500" },
  { status: "ONGOING", label: "Ongoing", open: true, dot: "bg-blue-500" },
  { status: "UPCOMING", label: "Upcoming", open: false, dot: "bg-slate-400" },
] as const;

export default async function MaintenanceDashboardPage() {
  const projects = await prisma.maintenanceProject.findMany({
    include: {
      activities: true,
      providers: true,
      financials: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: [{ year: "desc" }, { code: "asc" }],
  });

  const rows = projects.map((p) => {
    const plannedEnd = maintenancePlannedEnd(p.activities);
    const actualEnd = maintenanceActualEnd(p.activities);
    const actualCostTotal = p.providers.reduce((s, pr) => s + Number(pr.actualCost), 0);
    const financial = p.financials[0];
    return {
      project: p,
      progress: maintenanceProgress(p.activities),
      plannedEnd,
      actualEnd,
      delayDays: maintenanceWorstDelay(p.activities),
      actualCostTotal,
      actualSaving: financial?.actualSaving != null ? Number(financial.actualSaving) : null,
      estimatedPayback: financial
        ? `${financial.estimatedPaybackValue ?? "—"} ${financial.paybackUnit.toLowerCase()}`
        : "—",
      actualPayback: financial
        ? `${financial.actualPaybackValue ?? "—"} ${financial.paybackUnit.toLowerCase()}`
        : "—",
    };
  });

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <h1 className="text-xl font-semibold bg-gradient-to-r from-fuchsia-700 to-teal-700 bg-clip-text text-transparent">
        Dashboard Ejecutivo · Mantenimiento
      </h1>

      {BLOCKS.map((block) => {
        const blockRows = rows.filter((r) => r.project.projectStatus === block.status);
        const totalCost = blockRows.reduce((s, r) => s + r.actualCostTotal, 0);
        const avgProgress =
          blockRows.length === 0 ? 0 : blockRows.reduce((s, r) => s + r.progress, 0) / blockRows.length;

        return (
          <details key={block.status} open={block.open} className={card}>
            <summary className="cursor-pointer font-semibold flex items-center justify-between gap-3 flex-wrap [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2 text-slate-800">
                <span className={`w-2 h-2 rounded-full ${block.dot}`} />
                {block.label}
                <span className="text-slate-400 font-normal text-sm">({blockRows.length})</span>
              </span>
              <span className="text-xs text-slate-500 font-normal flex items-center gap-3">
                <span>Costo proveedor total {formatUsd(totalCost)}</span>
                <span>Progreso prom. {formatPct(avgProgress)}</span>
              </span>
            </summary>

            <div className="overflow-x-auto mt-3">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className={th}>Site</th>
                    <th className={th}>Year</th>
                    <th className={th}>Proyecto</th>
                    <th className={th}>Encargado</th>
                    <th className={th}>Categoría</th>
                    <th className={th}>Costo proveedor</th>
                    <th className={th}>Fin plan</th>
                    <th className={th}>Fin real</th>
                    <th className={th}>Avance/Atraso</th>
                    <th className={th}>Progreso</th>
                    <th className={th}>Ahorro real</th>
                    <th className={th}>Payback est.</th>
                    <th className={th}>Payback real</th>
                    <th className={th + " min-w-[260px]"}>Comentarios</th>
                  </tr>
                </thead>
                <tbody>
                  {blockRows.map((r) => (
                    <tr key={r.project.id} className="border-b border-slate-100 last:border-0 hover:bg-teal-50/40 transition">
                      <td className={td}>{r.project.site ?? "—"}</td>
                      <td className={td}>{r.project.year ?? "—"}</td>
                      <td className={td}>
                        <Link
                          href={`/maintenance/${encodeURIComponent(r.project.code)}`}
                          className="font-medium text-teal-700 hover:underline"
                        >
                          {r.project.projectName}
                        </Link>
                        <div className="text-[11px] text-slate-400 font-mono">{r.project.code}</div>
                      </td>
                      <td className={td}>{r.project.owner ?? "—"}</td>
                      <td className={td}>{r.project.category ?? "—"}</td>
                      <td className={td}>{formatUsd(r.actualCostTotal)}</td>
                      <td className={td}>{formatDate(r.plannedEnd)}</td>
                      <td className={td}>{formatDate(r.actualEnd)}</td>
                      <td className={td}>
                        <DelayBadge days={r.delayDays} />
                      </td>
                      <td className={td}>
                        <ProgressBar value={r.progress} colorClass="bg-teal-500" />
                      </td>
                      <td className={td}>{formatUsd(r.actualSaving)}</td>
                      <td className={td}>{r.estimatedPayback}</td>
                      <td className={td}>{r.actualPayback}</td>
                      <td className={td + " min-w-[260px] whitespace-normal"}>{r.project.comments ?? "—"}</td>
                    </tr>
                  ))}
                  {blockRows.length === 0 && (
                    <tr>
                      <td className={td} colSpan={14}>
                        Sin proyectos en este estado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </details>
        );
      })}
    </div>
  );
}
