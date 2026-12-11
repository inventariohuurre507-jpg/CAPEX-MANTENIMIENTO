import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  plannedEndWeek,
  actualEndWeek,
  projectProgress,
  currentStage,
  weekToDate,
  capitalTotals,
  advanceDelayDays,
  currentWeekNumber,
} from "@/lib/calc";
import { formatUsd, formatPct, formatDate } from "@/lib/format";
import { card, th, td } from "@/lib/ui";
import { ExecutionBadge, DelayBadge } from "@/components/StatusBadge";
import { ProgressBar } from "@/components/ProgressBar";

export const dynamic = "force-dynamic";

const BLOCKS = [
  { status: "CLOSED", label: "Closed", open: false, dot: "bg-emerald-500" },
  { status: "ONGOING", label: "Ongoing", open: true, dot: "bg-blue-500" },
  { status: "UPCOMING", label: "Upcoming", open: false, dot: "bg-slate-400" },
] as const;

export default async function CapexDashboardPage() {
  const projects = await prisma.capexProject.findMany({
    include: {
      phases: { include: { activities: true } },
      activities: true,
      capitalEntries: true,
      financials: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: [{ capexYear: "desc" }, { capexCode: "asc" }],
  });

  const rows = projects.map((p) => {
    const plannedEnd = plannedEndWeek(p.activities);
    const actualEnd = actualEndWeek(p.activities);
    const currentWeek = currentWeekNumber(p.capexYear);
    const plannedEndDate = plannedEnd != null ? weekToDate(p.capexYear, plannedEnd) : null;
    const actualEndDate = actualEnd != null ? weekToDate(p.capexYear, actualEnd) : null;
    const { budgetUsd, actualExpenseUsd, executionPct } = capitalTotals(p.capitalEntries);
    const financial = p.financials[0];
    return {
      project: p,
      progress: projectProgress(p.activities, "actualProgress", currentWeek),
      stage: currentStage(p.phases, currentWeek),
      plannedEndDate,
      actualEndDate,
      delayDays: advanceDelayDays(plannedEndDate, actualEndDate),
      budgetUsd,
      actualExpenseUsd,
      executionPct,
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
      <h1 className="text-xl font-semibold bg-gradient-to-r from-violet-700 to-indigo-700 bg-clip-text text-transparent">
        Dashboard Ejecutivo · CAPEX
      </h1>

      {BLOCKS.map((block) => {
        const blockRows = rows.filter((r) => r.project.projectStatus === block.status);
        const totalBudget = blockRows.reduce((s, r) => s + r.budgetUsd, 0);
        const totalActual = blockRows.reduce((s, r) => s + r.actualExpenseUsd, 0);
        const totalExecution = totalBudget === 0 ? 0 : (totalActual / totalBudget) * 100;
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
                <span>Budget {formatUsd(totalBudget)}</span>
                <span>Actual {formatUsd(totalActual)}</span>
                <span className="flex items-center gap-1">
                  Ejecución <ExecutionBadge pct={totalExecution} />
                </span>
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
                    <th className={th}>Categoría</th>
                    <th className={th}>Budget</th>
                    <th className={th}>Actual</th>
                    <th className={th}>Ejec.%</th>
                    <th className={th}>Fin plan</th>
                    <th className={th}>Fin real</th>
                    <th className={th}>Avance/Atraso</th>
                    <th className={th}>Fase actual</th>
                    <th className={th}>Progreso</th>
                    <th className={th}>Ahorro real</th>
                    <th className={th}>Payback est.</th>
                    <th className={th}>Payback real</th>
                    <th className={th}>Comentarios</th>
                  </tr>
                </thead>
                <tbody>
                  {blockRows.map((r) => (
                    <tr key={r.project.id} className="border-b border-slate-100 last:border-0 hover:bg-indigo-50/40 transition">
                      <td className={td}>{r.project.site}</td>
                      <td className={td}>{r.project.capexYear}</td>
                      <td className={td}>
                        <Link
                          href={`/capex/${encodeURIComponent(r.project.capexCode)}`}
                          className="font-medium text-indigo-700 hover:underline"
                        >
                          {r.project.projectName}
                        </Link>
                        <div className="text-[11px] text-slate-400 font-mono">{r.project.capexCode}</div>
                      </td>
                      <td className={td}>{r.project.category ?? "—"}</td>
                      <td className={td}>{formatUsd(r.budgetUsd)}</td>
                      <td className={td}>{formatUsd(r.actualExpenseUsd)}</td>
                      <td className={td}>
                        <ExecutionBadge pct={r.executionPct} />
                      </td>
                      <td className={td}>{formatDate(r.plannedEndDate)}</td>
                      <td className={td}>{formatDate(r.actualEndDate)}</td>
                      <td className={td}>
                        <DelayBadge days={r.delayDays} />
                      </td>
                      <td className={td}>{r.stage ?? "—"}</td>
                      <td className={td}>
                        <ProgressBar value={r.progress} colorClass="bg-indigo-500" />
                      </td>
                      <td className={td}>{formatUsd(r.actualSaving)}</td>
                      <td className={td}>{r.estimatedPayback}</td>
                      <td className={td}>{r.actualPayback}</td>
                      <td className={td}>{r.project.comments ?? "—"}</td>
                    </tr>
                  ))}
                  {blockRows.length === 0 && (
                    <tr>
                      <td className={td} colSpan={16}>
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
