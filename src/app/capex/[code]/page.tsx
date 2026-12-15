import { notFound } from "next/navigation";
import Link from "next/link";
import type { CapexPhase, CapexActivity, CapexSubProject } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  createSubProject,
  updateSubProject,
  deleteSubProject,
  createPhase,
  updatePhase,
  deletePhase,
  createActivity,
  updateActivity,
  deleteActivity,
  createCapitalEntry,
  updateCapitalEntry,
  deleteCapitalEntry,
  updateCapexProject,
  deleteCapexProject,
} from "../actions";
import {
  createFinancialRecord,
  updateFinancialRecord,
  deleteFinancialRecord,
} from "@/lib/actions/financial";
import { Gantt } from "@/components/Gantt";
import {
  plannedEndWeek,
  actualEndWeek,
  projectProgress,
  currentStage,
  weekToDate,
  capitalTotals,
  advanceDelayDays,
  currentWeekNumber,
  stepProgress,
  continuousWeekToIsoYearWeek,
} from "@/lib/calc";
import { formatUsd, formatPct, formatDate } from "@/lib/format";
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  EXPENSE_STATUSES,
  LEDGER_STATUSES,
  PO_STATUSES,
  PAYBACK_UNITS,
} from "@/lib/constants";
import { input, label, btn, btnGhost, btnDanger, card, th, td } from "@/lib/ui";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function CapexDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ codeError?: string }>;
}) {
  const { code } = await params;
  const { codeError } = await searchParams;
  const capexCode = decodeURIComponent(code);

  const project = await prisma.capexProject.findUnique({
    where: { capexCode },
    include: {
      subProjects: { orderBy: { order: "asc" } },
      phases: { orderBy: { order: "asc" }, include: { activities: { orderBy: { order: "asc" } } } },
      activities: true,
      capitalEntries: { orderBy: { createdAt: "asc" } },
      financials: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!project) notFound();

  const allActivities = project.activities;
  const plannedEnd = plannedEndWeek(allActivities);
  const actualEnd = actualEndWeek(allActivities);
  const currentWeek = currentWeekNumber(project.capexYear);
  const progress = projectProgress(allActivities, "actualProgress", currentWeek);
  const stage = currentStage(project.phases, currentWeek);
  const totalWeeks = Math.max(plannedEnd ?? 0, actualEnd ?? 0, 4);

  // Sub-proyectos: agrupacion opcional de fases dentro del mismo CAPEX (ej.
  // varios instrumentos/proveedores, cada uno con su propio Engineering →
  // Commissioning). Fases sin subProjectId quedan sueltas, como siempre.
  const ungroupedPhases = project.phases.filter((p) => !p.subProjectId);
  const subProjectSections = project.subProjects.map((sp) => {
    const phases = project.phases.filter((p) => p.subProjectId === sp.id);
    const activities = phases.flatMap((p) => p.activities);
    const spPlannedEnd = plannedEndWeek(activities);
    const spActualEnd = actualEndWeek(activities);
    return {
      subProject: sp,
      phases,
      progress: projectProgress(activities, "actualProgress", currentWeek),
      stage: currentStage(phases, currentWeek),
      plannedEndDate: spPlannedEnd != null ? weekToDate(project.capexYear, spPlannedEnd) : null,
      actualEndDate: spActualEnd != null ? weekToDate(project.capexYear, spActualEnd) : null,
    };
  });
  const ganttPhases = [
    ...ungroupedPhases.map((p) => ({ ...p, groupLabel: null as string | null })),
    ...subProjectSections.flatMap((s) =>
      s.phases.map((p, idx) => ({ ...p, groupLabel: idx === 0 ? s.subProject.name : null }))
    ),
  ];

  const plannedEndDate = plannedEnd != null ? weekToDate(project.capexYear, plannedEnd) : null;
  const actualEndDate = actualEnd != null ? weekToDate(project.capexYear, actualEnd) : null;
  const delayDays = advanceDelayDays(plannedEndDate, actualEndDate);

  const { budgetUsd, actualExpenseUsd, executionPct } = capitalTotals(project.capitalEntries);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-indigo-500 font-semibold">{project.capexCode}</div>
          <h1 className="text-xl font-semibold text-slate-800">{project.projectName}</h1>
          <div className="text-sm text-slate-500 mt-1.5 flex items-center gap-2 flex-wrap">
            <span>{project.site}</span>
            <span className="text-slate-300">·</span>
            <span>{project.capexYear}</span>
            <span className="text-slate-300">·</span>
            <span>{project.category ?? "—"}</span>
            <StatusBadge status={project.projectStatus} />
          </div>
        </div>
        <details key={project.updatedAt.getTime()} className="text-sm">
          <summary className={btnGhost + " cursor-pointer list-none"}>Editar proyecto</summary>
          <div className={card + " mt-2 w-80"}>
            <form action={updateCapexProject} className="space-y-2">
              <input type="hidden" name="id" value={project.id} />
              <input type="hidden" name="currentCapexCode" value={project.capexCode} />
              {codeError && (
                <div className="text-xs text-rose-600 bg-rose-50 rounded p-2">
                  Ya existe un CAPEX con ese código. Elige otro.
                </div>
              )}
              <div>
                <label className={label}>Código CAPEX</label>
                <input name="capexCode" defaultValue={project.capexCode} required className={input} />
              </div>
              <div>
                <label className={label}>Nombre</label>
                <input name="projectName" defaultValue={project.projectName} required className={input} />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className={label}>Año</label>
                  <input name="capexYear" type="number" defaultValue={project.capexYear} className={input} />
                </div>
                <div className="flex-1">
                  <label className={label}>Site</label>
                  <input name="site" defaultValue={project.site} className={input} />
                </div>
              </div>
              <div>
                <label className={label}>Categoría</label>
                <input name="category" defaultValue={project.category ?? ""} className={input} />
              </div>
              <div>
                <label className={label}>Status</label>
                <select name="projectStatus" defaultValue={project.projectStatus} className={input}>
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {PROJECT_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>Fecha inicio (kickoff)</label>
                <input
                  name="startDate"
                  type="date"
                  defaultValue={project.startDate ? project.startDate.toISOString().slice(0, 10) : ""}
                  className={input}
                />
              </div>
              <div>
                <label className={label}>Comentarios</label>
                <input name="comments" defaultValue={project.comments ?? ""} className={input} />
              </div>
              <button type="submit" className={btn}>
                Guardar
              </button>
            </form>
            <form action={deleteCapexProject} className="mt-2">
              <input type="hidden" name="id" value={project.id} />
              <button type="submit" className={btnDanger}>
                Eliminar proyecto
              </button>
            </form>
          </div>
        </details>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <SummaryStat label="Progreso" value={formatPct(progress)} />
        <SummaryStat label="Fase actual" value={stage ?? "—"} />
        <SummaryStat label="Fin planeado" value={formatDate(plannedEndDate)} />
        <SummaryStat label="Fin real" value={formatDate(actualEndDate)} />
        <SummaryStat
          label="Avance/Atraso"
          value={delayDays == null ? "—" : `${delayDays > 0 ? "+" : ""}${delayDays} días`}
          tone={delayDays == null ? undefined : delayDays > 0 ? "bad" : "good"}
        />
      </div>

      {/* Schedule */}
      <section className={card}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-slate-800">
            <span className="inline-block w-1.5 h-4 rounded-full bg-indigo-600 align-middle mr-2" />
            Cronograma (Módulo 1)
          </h2>
          <div className="flex gap-2">
            <details key={"sp" + project.subProjects.length}>
              <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Sub-proyecto</summary>
              <form action={createSubProject} className="flex gap-2 mt-2 items-end">
                <input type="hidden" name="projectId" value={project.id} />
                <input type="hidden" name="capexCode" value={project.capexCode} />
                <div>
                  <label className={label}>Nombre de sub-proyecto</label>
                  <input name="name" required placeholder="Ej. Thermtest Instruments" className={input} />
                </div>
                <div>
                  <label className={label}>Orden</label>
                  <input name="order" type="number" defaultValue={project.subProjects.length} className={input} />
                </div>
                <button type="submit" className={btn}>
                  Agregar
                </button>
              </form>
            </details>
            <details key={project.phases.length}>
              <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Fase</summary>
              <form action={createPhase} className="flex gap-2 mt-2 items-end">
                <input type="hidden" name="projectId" value={project.id} />
                <input type="hidden" name="capexCode" value={project.capexCode} />
                <div>
                  <label className={label}>Nombre de fase</label>
                  <input name="name" required className={input} />
                </div>
                <div>
                  <label className={label}>Orden</label>
                  <input name="order" type="number" defaultValue={project.phases.length} className={input} />
                </div>
                <button type="submit" className={btn}>
                  Agregar
                </button>
              </form>
            </details>
          </div>
        </div>

        <Gantt
          phases={ganttPhases}
          totalWeeks={totalWeeks}
          currentWeek={currentWeek}
        />

        <div className="mt-6 space-y-5">
          {ungroupedPhases.map((phase) => (
            <PhaseCard
              key={phase.id}
              phase={phase}
              projectId={project.id}
              capexCode={project.capexCode}
              capexYear={project.capexYear}
              currentWeek={currentWeek}
              subProjects={project.subProjects}
            />
          ))}

          {subProjectSections.map((s) => (
            <div key={s.subProject.id} className="border border-slate-200 rounded-lg p-3 bg-slate-50/50">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {s.subProject.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {formatPct(s.progress)} progreso · {s.stage ?? "—"} · Fin plan{" "}
                    {formatDate(s.plannedEndDate)} · Fin real {formatDate(s.actualEndDate)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <details key={"phase" + s.phases.length}>
                    <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Fase</summary>
                    <form action={createPhase} className="flex gap-2 mt-2 items-end">
                      <input type="hidden" name="projectId" value={project.id} />
                      <input type="hidden" name="subProjectId" value={s.subProject.id} />
                      <input type="hidden" name="capexCode" value={project.capexCode} />
                      <div>
                        <label className={label}>Nombre de fase</label>
                        <input name="name" required className={input} />
                      </div>
                      <div>
                        <label className={label}>Orden</label>
                        <input name="order" type="number" defaultValue={s.phases.length} className={input} />
                      </div>
                      <button type="submit" className={btn}>
                        Agregar
                      </button>
                    </form>
                  </details>
                  <details key={s.subProject.updatedAt.getTime()}>
                    <summary className={btnGhost + " cursor-pointer list-none text-xs"}>
                      Editar sub-proyecto
                    </summary>
                    <form action={updateSubProject} className="flex gap-2 mt-2 items-end">
                      <input type="hidden" name="id" value={s.subProject.id} />
                      <input type="hidden" name="capexCode" value={project.capexCode} />
                      <input name="name" defaultValue={s.subProject.name} className={input} />
                      <input name="order" type="number" defaultValue={s.subProject.order} className={input} />
                      <button type="submit" className={btn}>
                        Guardar
                      </button>
                    </form>
                    <form action={deleteSubProject} className="mt-1">
                      <input type="hidden" name="id" value={s.subProject.id} />
                      <input type="hidden" name="capexCode" value={project.capexCode} />
                      <button type="submit" className={btnDanger}>
                        Eliminar sub-proyecto
                      </button>
                    </form>
                  </details>
                </div>
              </div>

              <div className="space-y-5">
                {s.phases.map((phase) => (
                  <PhaseCard
                    key={phase.id}
                    phase={phase}
                    projectId={project.id}
                    capexCode={project.capexCode}
                    capexYear={project.capexYear}
                    currentWeek={currentWeek}
                    subProjects={project.subProjects}
                  />
                ))}
                {s.phases.length === 0 && (
                  <div className="text-xs text-slate-400">Sin fases en este sub-proyecto.</div>
                )}
              </div>
            </div>
          ))}

          {project.phases.length === 0 && (
            <div className="text-sm text-slate-400">Agrega una fase para empezar el cronograma.</div>
          )}
        </div>
      </section>

      {/* Capital Follow Up */}
      <section className={card}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-slate-800">
            <span className="inline-block w-1.5 h-4 rounded-full bg-amber-500 align-middle mr-2" />
            Capital Follow Up (Módulo 4)
          </h2>
          <div className="flex items-center gap-2">
            <Link
              href={`/capex/${encodeURIComponent(project.capexCode)}/capital-follow-up/print`}
              className={btnGhost + " text-xs"}
            >
              PDF Capital Follow Up
            </Link>
            <details key={project.capitalEntries.length}>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Registro</summary>
            <form action={createCapitalEntry} className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2 items-end">
              <input type="hidden" name="capexProjectId" value={project.id} />
              <input type="hidden" name="capexCode" value={project.capexCode} />
              <div className="col-span-2">
                <label className={label}>Concepto</label>
                <input name="concept" required placeholder='"Total BUDGET", "30% downpayment"...' className={input} />
              </div>
              <div>
                <label className={label}>Proveedor</label>
                <input name="provider" className={input} />
              </div>
              <div>
                <label className={label}>Purchase Order</label>
                <input name="purchaseOrder" className={input} />
              </div>
              <div>
                <label className={label}>CAPEX (USD)</label>
                <input
                  name="amountUsd"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  className={input}
                  placeholder="monto (el signo lo pone Expense Status)"
                />
              </div>
              <div>
                <label className={label}>Expense Status</label>
                <select name="expenseStatus" defaultValue="BUDGET" className={input}>
                  {EXPENSE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>CAPEX Status</label>
                <select name="ledgerStatus" defaultValue="OPEN" className={input}>
                  {LEDGER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>PO Status</label>
                <select name="poStatus" defaultValue="" className={input}>
                  <option value="">—</option>
                  {PO_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>Fecha de pago</label>
                <input name="paymentDate" type="date" className={input} />
              </div>
              <div className="col-span-2 md:col-span-3">
                <label className={label}>Comentarios</label>
                <input name="comments" className={input} />
              </div>
              <div>
                <button type="submit" className={btn}>
                  Agregar
                </button>
              </div>
            </form>
            </details>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
          <SummaryStat label="Budget" value={formatUsd(budgetUsd)} />
          <SummaryStat label="Actual Expense" value={formatUsd(actualExpenseUsd)} />
          <SummaryStat
            label="Budget disponible"
            value={formatUsd(budgetUsd - actualExpenseUsd)}
            tone={budgetUsd - actualExpenseUsd < 0 ? "bad" : "good"}
          />
          <SummaryStat
            label="Ejecución"
            value={formatPct(executionPct)}
            tone={executionPct > 100 ? "bad" : undefined}
          />
        </div>

        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className={th}>Concepto</th>
              <th className={th}>Proveedor</th>
              <th className={th}>PO</th>
              <th className={th}>CAPEX USD</th>
              <th className={th}>Expense</th>
              <th className={th}>PO Status</th>
              <th className={th}>Fecha pago</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {project.capitalEntries.map((e) => (
              <tr key={e.id} className="border-b last:border-0">
                <td className={td}>{e.concept}</td>
                <td className={td}>{e.provider ?? "—"}</td>
                <td className={td}>{e.purchaseOrder ?? "—"}</td>
                <td className={td + (Number(e.amountUsd) < 0 ? " text-red-600" : " text-emerald-700")}>
                  {formatUsd(Number(e.amountUsd))}
                </td>
                <td className={td}>
                  <StatusBadge status={e.expenseStatus} />
                </td>
                <td className={td}>{e.poStatus ? <StatusBadge status={e.poStatus} /> : "—"}</td>
                <td className={td}>{formatDate(e.paymentDate)}</td>
                <td className={td}>
                  <details key={e.updatedAt.getTime()}>
                    <summary className="cursor-pointer list-none text-xs text-indigo-700 font-medium">Editar</summary>
                    <form
                      action={updateCapitalEntry}
                      className="grid grid-cols-2 gap-2 mt-2 p-3 border border-slate-200 rounded-lg bg-slate-50 w-80 shadow-sm"
                    >
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="capexCode" value={project.capexCode} />
                      <div className="col-span-2">
                        <label className={label}>Concepto</label>
                        <input name="concept" defaultValue={e.concept} className={input} />
                      </div>
                      <div>
                        <label className={label}>Proveedor</label>
                        <input name="provider" defaultValue={e.provider ?? ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>PO</label>
                        <input name="purchaseOrder" defaultValue={e.purchaseOrder ?? ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>CAPEX USD</label>
                        <input
                          name="amountUsd"
                          type="number"
                          step="0.01"
                          min="0"
                          defaultValue={Math.abs(Number(e.amountUsd))}
                          className={input}
                        />
                      </div>
                      <div>
                        <label className={label}>Expense Status</label>
                        <select name="expenseStatus" defaultValue={e.expenseStatus} className={input}>
                          {EXPENSE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={label}>CAPEX Status</label>
                        <select name="ledgerStatus" defaultValue={e.ledgerStatus} className={input}>
                          {LEDGER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={label}>PO Status</label>
                        <select name="poStatus" defaultValue={e.poStatus ?? ""} className={input}>
                          <option value="">—</option>
                          {PO_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={label}>Fecha pago</label>
                        <input
                          name="paymentDate"
                          type="date"
                          defaultValue={e.paymentDate ? e.paymentDate.toISOString().slice(0, 10) : ""}
                          className={input}
                        />
                      </div>
                      <div className="col-span-2">
                        <label className={label}>Comentarios</label>
                        <input name="comments" defaultValue={e.comments ?? ""} className={input} />
                      </div>
                      <div className="col-span-2">
                        <button type="submit" className={btn}>
                          Guardar
                        </button>
                      </div>
                    </form>
                    <form action={deleteCapitalEntry} className="mt-1">
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="capexCode" value={project.capexCode} />
                      <button type="submit" className={btnDanger}>
                        Eliminar
                      </button>
                    </form>
                  </details>
                </td>
              </tr>
            ))}
            {project.capitalEntries.length === 0 && (
              <tr>
                <td className={td} colSpan={8}>
                  Sin registros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {/* Financial */}
      <section className={card}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-slate-800">
            <span className="inline-block w-1.5 h-4 rounded-full bg-emerald-600 align-middle mr-2" />
            Información Financiera (Módulo 3)
          </h2>
          <details key={project.financials.length}>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Registro</summary>
            <form action={createFinancialRecord} className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2 items-end">
              <input type="hidden" name="kind" value="capex" />
              <input type="hidden" name="ownerId" value={project.id} />
              <input type="hidden" name="code" value={project.capexCode} />
              <div>
                <label className={label}>Ahorro estimado (USD)</label>
                <input name="estimatedSaving" type="number" step="0.01" className={input} />
              </div>
              <div>
                <label className={label}>Payback estimado</label>
                <input name="estimatedPaybackValue" type="number" step="0.1" className={input} />
              </div>
              <div>
                <label className={label}>Unidad</label>
                <select name="paybackUnit" defaultValue="MONTHS" className={input}>
                  {PAYBACK_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>Ahorro real (USD)</label>
                <input name="actualSaving" type="number" step="0.01" className={input} />
              </div>
              <div>
                <label className={label}>Payback real</label>
                <input name="actualPaybackValue" type="number" step="0.1" className={input} />
              </div>
              <div className="col-span-2 md:col-span-3">
                <label className={label}>Comentarios</label>
                <input name="notes" className={input} />
              </div>
              <div>
                <button type="submit" className={btn}>
                  Agregar
                </button>
              </div>
            </form>
          </details>
        </div>

        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className={th}>Ahorro est.</th>
              <th className={th}>Payback est.</th>
              <th className={th}>Ahorro real</th>
              <th className={th}>Payback real</th>
              <th className={th}>Notas</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {project.financials.map((f) => (
              <tr key={f.id} className="border-b last:border-0">
                <td className={td}>{formatUsd(f.estimatedSaving ? Number(f.estimatedSaving) : null)}</td>
                <td className={td}>
                  {f.estimatedPaybackValue ?? "—"} {f.estimatedPaybackValue != null ? f.paybackUnit.toLowerCase() : ""}
                </td>
                <td className={td}>{formatUsd(f.actualSaving ? Number(f.actualSaving) : null)}</td>
                <td className={td}>
                  {f.actualPaybackValue ?? "—"} {f.actualPaybackValue != null ? f.paybackUnit.toLowerCase() : ""}
                </td>
                <td className={td}>{f.notes ?? "—"}</td>
                <td className={td}>
                  <details key={f.updatedAt.getTime()}>
                    <summary className="cursor-pointer list-none text-xs text-indigo-700">Editar</summary>
                    <form
                      action={updateFinancialRecord}
                      className="grid grid-cols-2 gap-2 mt-2 p-2 border rounded bg-slate-50 w-72"
                    >
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="kind" value="capex" />
                      <input type="hidden" name="code" value={project.capexCode} />
                      <div>
                        <label className={label}>Ahorro estimado</label>
                        <input name="estimatedSaving" type="number" step="0.01" defaultValue={f.estimatedSaving ? Number(f.estimatedSaving) : ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>Payback estimado</label>
                        <input name="estimatedPaybackValue" type="number" step="0.1" defaultValue={f.estimatedPaybackValue ?? ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>Unidad</label>
                        <select name="paybackUnit" defaultValue={f.paybackUnit} className={input}>
                          {PAYBACK_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={label}>Ahorro real</label>
                        <input name="actualSaving" type="number" step="0.01" defaultValue={f.actualSaving ? Number(f.actualSaving) : ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>Payback real</label>
                        <input name="actualPaybackValue" type="number" step="0.1" defaultValue={f.actualPaybackValue ?? ""} className={input} />
                      </div>
                      <div className="col-span-2">
                        <label className={label}>Notas</label>
                        <input name="notes" defaultValue={f.notes ?? ""} className={input} />
                      </div>
                      <div className="col-span-2">
                        <button type="submit" className={btn}>
                          Guardar
                        </button>
                      </div>
                    </form>
                    <form action={deleteFinancialRecord} className="mt-1">
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="kind" value="capex" />
                      <input type="hidden" name="code" value={project.capexCode} />
                      <button type="submit" className={btnDanger}>
                        Eliminar
                      </button>
                    </form>
                  </details>
                </td>
              </tr>
            ))}
            {project.financials.length === 0 && (
              <tr>
                <td className={td} colSpan={6}>
                  Sin registros financieros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function YearSelect({ name, defaultValue, capexYear }: { name: string; defaultValue: number; capexYear: number }) {
  const years = [capexYear - 1, capexYear, capexYear + 1, capexYear + 2];
  return (
    <select name={name} defaultValue={defaultValue} className={input}>
      {years.map((y) => (
        <option key={y} value={y}>
          {y}
        </option>
      ))}
    </select>
  );
}

function PhaseCard({
  phase,
  projectId,
  capexCode,
  capexYear,
  currentWeek,
  subProjects,
}: {
  phase: CapexPhase & { activities: CapexActivity[] };
  projectId: string;
  capexCode: string;
  capexYear: number;
  currentWeek: number | null;
  subProjects: CapexSubProject[];
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="font-medium text-sm text-slate-700">{phase.name}</div>
        <div className="flex gap-2">
          <details key={phase.activities.length}>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Actividad</summary>
            <form action={createActivity} className="grid grid-cols-3 md:grid-cols-5 gap-2 mt-2 items-end">
              <input type="hidden" name="projectId" value={projectId} />
              <input type="hidden" name="phaseId" value={phase.id} />
              <input type="hidden" name="capexCode" value={capexCode} />
              <div className="col-span-2">
                <label className={label}>Nombre</label>
                <input name="name" required className={input} />
              </div>
              <div>
                <label className={label}>Orden</label>
                <input name="order" type="number" defaultValue={0} className={input} />
              </div>
              <div>
                <label className={label}>Plan inicio (sem. ISO)</label>
                <div className="flex gap-1">
                  <input name="plannedStartWeek" type="number" defaultValue={1} className={input} />
                  <YearSelect name="plannedStartYear" defaultValue={capexYear} capexYear={capexYear} />
                </div>
              </div>
              <div>
                <label className={label}>Plan duración (sem)</label>
                <input name="plannedDurationWeeks" type="number" defaultValue={1} className={input} />
              </div>
              <div className="col-span-3 md:col-span-5">
                <button type="submit" className={btn}>
                  Agregar actividad
                </button>
              </div>
            </form>
          </details>
          <details key={phase.updatedAt.getTime()}>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>Editar fase</summary>
            <form action={updatePhase} className="flex gap-2 mt-2 items-end flex-wrap">
              <input type="hidden" name="id" value={phase.id} />
              <input type="hidden" name="capexCode" value={capexCode} />
              <input name="name" defaultValue={phase.name} className={input} />
              <input name="order" type="number" defaultValue={phase.order} className={input} />
              <div>
                <label className={label}>Sub-proyecto</label>
                <select name="subProjectId" defaultValue={phase.subProjectId ?? ""} className={input}>
                  <option value="">General (sin agrupar)</option>
                  {subProjects.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className={btn}>
                Guardar
              </button>
            </form>
            <form action={deletePhase} className="mt-1">
              <input type="hidden" name="id" value={phase.id} />
              <input type="hidden" name="capexCode" value={capexCode} />
              <button type="submit" className={btnDanger}>
                Eliminar fase
              </button>
            </form>
          </details>
        </div>
      </div>

      <table className="w-full mt-2">
        <thead>
          <tr className="border-b">
            <th className={th}>Actividad</th>
            <th className={th}>Plan inicio</th>
            <th className={th}>Plan dur.</th>
            <th className={th}>Plan %</th>
            <th className={th}>Real inicio</th>
            <th className={th}>Real dur.</th>
            <th className={th}>Real %</th>
            <th className={th}></th>
          </tr>
        </thead>
        <tbody>
          {phase.activities.map((a) => {
            const livePlanned = stepProgress(currentWeek, a.plannedStartWeek, a.plannedDurationWeeks);
            const liveActual = stepProgress(currentWeek, a.actualStartWeek, a.actualDurationWeeks);
            const plannedYW = continuousWeekToIsoYearWeek(capexYear, a.plannedStartWeek);
            const actualYW =
              a.actualStartWeek != null ? continuousWeekToIsoYearWeek(capexYear, a.actualStartWeek) : null;
            return (
              <tr key={a.id} className="border-b last:border-0">
                <td className={td}>{a.name}</td>
                <td className={td}>
                  W{plannedYW.isoWeek}
                  {plannedYW.year !== capexYear ? ` '${String(plannedYW.year).slice(2)}` : ""}
                </td>
                <td className={td}>{a.plannedDurationWeeks} sem</td>
                <td className={td}>{livePlanned}%</td>
                <td className={td}>
                  {actualYW ? (
                    <>
                      W{actualYW.isoWeek}
                      {actualYW.year !== capexYear ? ` '${String(actualYW.year).slice(2)}` : ""}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={td}>{a.actualDurationWeeks != null ? `${a.actualDurationWeeks} sem` : "—"}</td>
                <td className={td}>{liveActual}%</td>
                <td className={td}>
                  <details key={a.updatedAt.getTime()}>
                    <summary className="cursor-pointer list-none text-xs text-indigo-700">Editar</summary>
                    <form
                      action={updateActivity}
                      className="grid grid-cols-2 gap-2 mt-2 p-2 border rounded bg-slate-50 w-72"
                    >
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="phaseId" value={phase.id} />
                      <input type="hidden" name="capexCode" value={capexCode} />
                      <div className="col-span-2">
                        <label className={label}>Nombre</label>
                        <input name="name" defaultValue={a.name} className={input} />
                      </div>
                      <div>
                        <label className={label}>Orden</label>
                        <input name="order" type="number" defaultValue={a.order} className={input} />
                      </div>
                      <div>
                        <label className={label}>Plan inicio (sem. ISO)</label>
                        <div className="flex gap-1">
                          <input name="plannedStartWeek" type="number" defaultValue={plannedYW.isoWeek} className={input} />
                          <YearSelect name="plannedStartYear" defaultValue={plannedYW.year} capexYear={capexYear} />
                        </div>
                      </div>
                      <div>
                        <label className={label}>Plan duración</label>
                        <input name="plannedDurationWeeks" type="number" defaultValue={a.plannedDurationWeeks} className={input} />
                      </div>
                      <div>
                        <label className={label}>Real inicio (sem. ISO)</label>
                        <div className="flex gap-1">
                          <input
                            name="actualStartWeek"
                            type="number"
                            defaultValue={actualYW?.isoWeek ?? ""}
                            className={input}
                          />
                          <YearSelect
                            name="actualStartYear"
                            defaultValue={actualYW?.year ?? capexYear}
                            capexYear={capexYear}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={label}>Real duración</label>
                        <input name="actualDurationWeeks" type="number" defaultValue={a.actualDurationWeeks ?? ""} className={input} />
                      </div>
                      <div className="col-span-2 text-xs text-slate-400">
                        Plan {livePlanned}% · Real {liveActual}% (auto, según semana actual)
                      </div>
                      <div className="col-span-2 flex gap-2">
                        <button type="submit" className={btn}>
                          Guardar
                        </button>
                      </div>
                    </form>
                    <form action={deleteActivity} className="mt-1">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="capexCode" value={capexCode} />
                      <button type="submit" className={btnDanger}>
                        Eliminar
                      </button>
                    </form>
                  </details>
                </td>
              </tr>
            );
          })}
          {phase.activities.length === 0 && (
            <tr>
              <td className={td} colSpan={8}>
                Sin actividades.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function SummaryStat({
  label: l,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad";
}) {
  const borderColor = tone === "bad" ? "border-l-rose-500" : tone === "good" ? "border-l-emerald-500" : "border-l-indigo-400";
  return (
    <div className={card + " border-l-4 " + borderColor}>
      <div className="text-xs text-slate-400">{l}</div>
      <div
        className={
          "text-lg font-semibold mt-0.5 " +
          (tone === "bad" ? "text-rose-600" : tone === "good" ? "text-emerald-600" : "text-slate-800")
        }
      >
        {value}
      </div>
    </div>
  );
}
