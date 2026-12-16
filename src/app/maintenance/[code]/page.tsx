import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  updateMaintenanceProject,
  deleteMaintenanceProject,
  createMaintenanceActivity,
  updateMaintenanceActivity,
  deleteMaintenanceActivity,
  createProviderCost,
  updateProviderCost,
  deleteProviderCost,
  createProposal,
  updateProposal,
  deleteProposal,
  deleteProposalImage,
} from "../actions";
import {
  createFinancialRecord,
  updateFinancialRecord,
  deleteFinancialRecord,
} from "@/lib/actions/financial";
import { DateGantt } from "@/components/DateGantt";
import {
  maintenanceProgress,
  maintenanceActivityProgress,
  maintenancePlannedEnd,
  maintenanceActualEnd,
  maintenanceWorstDelay,
} from "@/lib/calc";
import { formatUsd, formatPct, formatDate } from "@/lib/format";
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL, PAYBACK_UNITS } from "@/lib/constants";
import { input, label, btnTeal, btnGhost, btnDanger, card, th, td } from "@/lib/ui";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function MaintenanceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ codeError?: string }>;
}) {
  const { code } = await params;
  const { codeError } = await searchParams;
  const projectCode = decodeURIComponent(code);

  const project = await prisma.maintenanceProject.findUnique({
    where: { code: projectCode },
    include: {
      activities: { orderBy: { order: "asc" } },
      providers: { orderBy: { createdAt: "asc" } },
      financials: { orderBy: { createdAt: "asc" } },
      proposals: { orderBy: { createdAt: "desc" }, include: { images: { orderBy: { order: "asc" } } } },
    },
  });

  if (!project) notFound();

  const progress = maintenanceProgress(project.activities);
  const plannedEnd = maintenancePlannedEnd(project.activities);
  const actualEnd = maintenanceActualEnd(project.activities);
  const delayDays = maintenanceWorstDelay(project.activities);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-teal-600 font-semibold">{project.code}</div>
          <h1 className="text-xl font-semibold text-slate-800">{project.projectName}</h1>
          <div className="text-sm text-slate-500 mt-1.5 flex items-center gap-2 flex-wrap">
            <span>{project.site ?? "—"}</span>
            <span className="text-slate-300">·</span>
            <span>{project.year ?? "—"}</span>
            <span className="text-slate-300">·</span>
            <span>{project.category ?? "—"}</span>
            <StatusBadge status={project.projectStatus} />
            {project.owner && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-600">Encargado: {project.owner}</span>
              </>
            )}
            {project.targetEndDate && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-600">Culminación: {formatDate(project.targetEndDate)}</span>
              </>
            )}
          </div>
        </div>
        <details className="text-sm">
          <summary className={btnGhost + " cursor-pointer list-none"}>Editar proyecto</summary>
          <div className={card + " mt-2 w-80"}>
            <form action={updateMaintenanceProject} className="space-y-2">
              <input type="hidden" name="id" value={project.id} />
              <input type="hidden" name="currentCode" value={project.code} />
              {codeError && (
                <div className="text-xs text-rose-600 bg-rose-50 rounded p-2">
                  Ya existe un proyecto de mantenimiento con ese código. Elige otro.
                </div>
              )}
              <div>
                <label className={label}>Código</label>
                <input name="code" defaultValue={project.code} required className={input} />
              </div>
              <div>
                <label className={label}>Nombre</label>
                <input name="projectName" defaultValue={project.projectName} required className={input} />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className={label}>Año</label>
                  <input name="year" type="number" defaultValue={project.year ?? ""} className={input} />
                </div>
                <div className="flex-1">
                  <label className={label}>Site</label>
                  <input name="site" defaultValue={project.site ?? ""} className={input} />
                </div>
              </div>
              <div>
                <label className={label}>Categoría</label>
                <input name="category" defaultValue={project.category ?? ""} className={input} />
              </div>
              <div>
                <label className={label}>Encargado</label>
                <input name="owner" defaultValue={project.owner ?? ""} className={input} />
              </div>
              <div>
                <label className={label}>Fecha de culminación</label>
                <input
                  name="targetEndDate"
                  type="date"
                  defaultValue={project.targetEndDate ? project.targetEndDate.toISOString().slice(0, 10) : ""}
                  className={input}
                />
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
                <label className={label}>Comentarios</label>
                <input name="comments" defaultValue={project.comments ?? ""} className={input} />
              </div>
              <button type="submit" className={btnTeal}>
                Guardar
              </button>
            </form>
            <form action={deleteMaintenanceProject} className="mt-2">
              <input type="hidden" name="id" value={project.id} />
              <button type="submit" className={btnDanger}>
                Eliminar proyecto
              </button>
            </form>
          </div>
        </details>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryStat label="Progreso" value={formatPct(progress)} />
        <SummaryStat label="Fin planeado" value={formatDate(plannedEnd)} />
        <SummaryStat label="Fin real" value={formatDate(actualEnd)} />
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
            <span className="inline-block w-1.5 h-4 rounded-full bg-teal-600 align-middle mr-2" />
            Cronograma (Módulo 2)
          </h2>
          <details>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Actividad</summary>
            <form action={createMaintenanceActivity} className="grid grid-cols-2 md:grid-cols-6 gap-2 mt-2 items-end">
              <input type="hidden" name="projectId" value={project.id} />
              <input type="hidden" name="code" value={project.code} />
              <div className="col-span-2">
                <label className={label}>Nombre</label>
                <input name="name" required className={input} />
              </div>
              <div>
                <label className={label}>Encargado</label>
                <input name="owner" className={input} />
              </div>
              <div>
                <label className={label}>Plan inicio</label>
                <input name="plannedStart" type="date" className={input} />
              </div>
              <div>
                <label className={label}>Plan fin</label>
                <input name="plannedEnd" type="date" className={input} />
              </div>
              <div>
                <label className={label}>Real inicio</label>
                <input name="actualStart" type="date" className={input} />
              </div>
              <div>
                <label className={label}>Real fin</label>
                <input name="actualEnd" type="date" className={input} />
              </div>
              <div className="col-span-2 md:col-span-6">
                <button type="submit" className={btnTeal}>
                  Agregar
                </button>
              </div>
            </form>
          </details>
        </div>

        <DateGantt activities={project.activities} />

        <table className="w-full mt-4">
          <thead>
            <tr className="border-b">
              <th className={th}>Actividad</th>
              <th className={th}>Encargado</th>
              <th className={th}>Plan inicio</th>
              <th className={th}>Plan fin</th>
              <th className={th}>Real inicio</th>
              <th className={th}>Real fin</th>
              <th className={th}>Progreso</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {project.activities.map((a) => (
              <tr key={a.id} className="border-b last:border-0">
                <td className={td}>{a.name}</td>
                <td className={td}>{a.owner ?? "—"}</td>
                <td className={td}>{formatDate(a.plannedStart)}</td>
                <td className={td}>{formatDate(a.plannedEnd)}</td>
                <td className={td}>{formatDate(a.actualStart)}</td>
                <td className={td}>{formatDate(a.actualEnd)}</td>
                <td className={td}>{maintenanceActivityProgress(a)}%</td>
                <td className={td}>
                  <details>
                    <summary className="cursor-pointer list-none text-xs text-teal-700">Editar</summary>
                    <form
                      action={updateMaintenanceActivity}
                      className="grid grid-cols-2 gap-2 mt-2 p-2 border rounded bg-slate-50 w-72"
                    >
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="code" value={project.code} />
                      <div className="col-span-2">
                        <label className={label}>Nombre</label>
                        <input name="name" defaultValue={a.name} className={input} />
                      </div>
                      <div className="col-span-2">
                        <label className={label}>Encargado</label>
                        <input name="owner" defaultValue={a.owner ?? ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>Plan inicio</label>
                        <input name="plannedStart" type="date" defaultValue={a.plannedStart ? a.plannedStart.toISOString().slice(0, 10) : ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>Plan fin</label>
                        <input name="plannedEnd" type="date" defaultValue={a.plannedEnd ? a.plannedEnd.toISOString().slice(0, 10) : ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>Real inicio</label>
                        <input name="actualStart" type="date" defaultValue={a.actualStart ? a.actualStart.toISOString().slice(0, 10) : ""} className={input} />
                      </div>
                      <div>
                        <label className={label}>Real fin</label>
                        <input name="actualEnd" type="date" defaultValue={a.actualEnd ? a.actualEnd.toISOString().slice(0, 10) : ""} className={input} />
                      </div>
                      <div className="col-span-2">
                        <button type="submit" className={btnTeal}>
                          Guardar
                        </button>
                      </div>
                    </form>
                    <form action={deleteMaintenanceActivity} className="mt-1">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="code" value={project.code} />
                      <button type="submit" className={btnDanger}>
                        Eliminar
                      </button>
                    </form>
                  </details>
                </td>
              </tr>
            ))}
            {project.activities.length === 0 && (
              <tr>
                <td className={td} colSpan={8}>
                  Sin actividades.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {/* Provider costs */}
      <section className={card}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-slate-800">
            <span className="inline-block w-1.5 h-4 rounded-full bg-amber-500 align-middle mr-2" />
            Costos por Proveedor
          </h2>
          <details>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Proveedor</summary>
            <form action={createProviderCost} className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-2 items-end">
              <input type="hidden" name="projectId" value={project.id} />
              <input type="hidden" name="code" value={project.code} />
              <div>
                <label className={label}>Proveedor</label>
                <input name="providerName" required className={input} />
              </div>
              <div>
                <label className={label}>Costo real (USD)</label>
                <input name="actualCost" type="number" step="0.01" required className={input} />
              </div>
              <div className="flex items-center gap-2 pb-1.5">
                <input id="isForeignManufacture" name="isForeignManufacture" type="checkbox" />
                <label htmlFor="isForeignManufacture" className={label}>
                  Fabricación extranjera
                </label>
              </div>
              <div>
                <label className={label}>Costo local equivalente</label>
                <input name="localEquivalentCost" type="number" step="0.01" className={input} />
              </div>
              <div>
                <label className={label}>Notas</label>
                <input name="notes" className={input} />
              </div>
              <div className="col-span-2 md:col-span-5">
                <button type="submit" className={btnTeal}>
                  Agregar
                </button>
              </div>
            </form>
          </details>
        </div>

        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className={th}>Proveedor</th>
              <th className={th}>Costo real</th>
              <th className={th}>Extranjero</th>
              <th className={th}>Costo local eq.</th>
              <th className={th}>Diferencia</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {project.providers.map((p) => {
              const diff =
                p.localEquivalentCost != null
                  ? Number(p.actualCost) - Number(p.localEquivalentCost)
                  : null;
              return (
                <tr key={p.id} className="border-b last:border-0">
                  <td className={td}>{p.providerName}</td>
                  <td className={td}>{formatUsd(Number(p.actualCost))}</td>
                  <td className={td}>{p.isForeignManufacture ? "Sí" : "No"}</td>
                  <td className={td}>{p.localEquivalentCost != null ? formatUsd(Number(p.localEquivalentCost)) : "—"}</td>
                  <td className={td + (diff != null && diff > 0 ? " text-red-600" : diff != null ? " text-emerald-700" : "")}>
                    {diff != null ? formatUsd(diff) : "—"}
                  </td>
                  <td className={td}>
                    <details>
                      <summary className="cursor-pointer list-none text-xs text-teal-700">Editar</summary>
                      <form
                        action={updateProviderCost}
                        className="grid grid-cols-2 gap-2 mt-2 p-2 border rounded bg-slate-50 w-72"
                      >
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="code" value={project.code} />
                        <div className="col-span-2">
                          <label className={label}>Proveedor</label>
                          <input name="providerName" defaultValue={p.providerName} className={input} />
                        </div>
                        <div>
                          <label className={label}>Costo real</label>
                          <input name="actualCost" type="number" step="0.01" defaultValue={Number(p.actualCost)} className={input} />
                        </div>
                        <div className="flex items-center gap-2 pb-1.5">
                          <input
                            id={`foreign-${p.id}`}
                            name="isForeignManufacture"
                            type="checkbox"
                            defaultChecked={p.isForeignManufacture}
                          />
                          <label htmlFor={`foreign-${p.id}`} className={label}>
                            Extranjero
                          </label>
                        </div>
                        <div>
                          <label className={label}>Costo local eq.</label>
                          <input
                            name="localEquivalentCost"
                            type="number"
                            step="0.01"
                            defaultValue={p.localEquivalentCost != null ? Number(p.localEquivalentCost) : ""}
                            className={input}
                          />
                        </div>
                        <div>
                          <label className={label}>Notas</label>
                          <input name="notes" defaultValue={p.notes ?? ""} className={input} />
                        </div>
                        <div className="col-span-2">
                          <button type="submit" className={btnTeal}>
                            Guardar
                          </button>
                        </div>
                      </form>
                      <form action={deleteProviderCost} className="mt-1">
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="code" value={project.code} />
                        <button type="submit" className={btnDanger}>
                          Eliminar
                        </button>
                      </form>
                    </details>
                  </td>
                </tr>
              );
            })}
            {project.providers.length === 0 && (
              <tr>
                <td className={td} colSpan={6}>
                  Sin proveedores.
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
          <details>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Registro</summary>
            <form action={createFinancialRecord} className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2 items-end">
              <input type="hidden" name="kind" value="maintenance" />
              <input type="hidden" name="ownerId" value={project.id} />
              <input type="hidden" name="code" value={project.code} />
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
                <button type="submit" className={btnTeal}>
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
                  <details>
                    <summary className="cursor-pointer list-none text-xs text-teal-700">Editar</summary>
                    <form
                      action={updateFinancialRecord}
                      className="grid grid-cols-2 gap-2 mt-2 p-2 border rounded bg-slate-50 w-72"
                    >
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="kind" value="maintenance" />
                      <input type="hidden" name="code" value={project.code} />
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
                        <button type="submit" className={btnTeal}>
                          Guardar
                        </button>
                      </div>
                    </form>
                    <form action={deleteFinancialRecord} className="mt-1">
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="kind" value="maintenance" />
                      <input type="hidden" name="code" value={project.code} />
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

      {/* Investment proposals */}
      <section className={card}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-slate-800">
            <span className="inline-block w-1.5 h-4 rounded-full bg-purple-600 align-middle mr-2" />
            Propuestas de Inversión
          </h2>
          <details>
            <summary className={btnGhost + " cursor-pointer list-none text-xs"}>+ Propuesta</summary>
            <form
              action={createProposal}
              className="grid grid-cols-1 gap-2 mt-2 items-end w-96"
            >
              <input type="hidden" name="projectId" value={project.id} />
              <input type="hidden" name="code" value={project.code} />
              <div>
                <label className={label}>Título</label>
                <input name="title" required className={input} />
              </div>
              <div>
                <label className={label}>Justificación</label>
                <textarea name="justification" required rows={4} className={input} />
              </div>
              <div>
                <label className={label}>Imágenes (fotos, cotizaciones escaneadas)</label>
                <input name="images" type="file" accept="image/*" multiple className={input} />
              </div>
              <button type="submit" className={btnTeal}>
                Agregar propuesta
              </button>
            </form>
          </details>
        </div>

        <div className="space-y-3">
          {project.proposals.map((p) => (
            <div key={p.id} className="border border-slate-200 rounded-lg p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium text-sm text-slate-700">{p.title}</div>
                  <div className="text-xs text-slate-500 mt-1 whitespace-pre-wrap line-clamp-3">
                    {p.justification}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Link
                    href={`/maintenance/proposals/${p.id}/print`}
                    target="_blank"
                    className={btnGhost + " text-xs"}
                  >
                    Ver / Imprimir
                  </Link>
                  <details>
                    <summary className={btnGhost + " cursor-pointer list-none text-xs"}>Editar</summary>
                    <form
                      action={updateProposal}
                      className="grid grid-cols-1 gap-2 mt-2 p-3 border rounded bg-slate-50 w-96"
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="code" value={project.code} />
                      <div>
                        <label className={label}>Título</label>
                        <input name="title" defaultValue={p.title} required className={input} />
                      </div>
                      <div>
                        <label className={label}>Justificación</label>
                        <textarea
                          name="justification"
                          defaultValue={p.justification}
                          required
                          rows={4}
                          className={input}
                        />
                      </div>
                      <div>
                        <label className={label}>Agregar más imágenes</label>
                        <input name="images" type="file" accept="image/*" multiple className={input} />
                      </div>
                      <button type="submit" className={btnTeal}>
                        Guardar
                      </button>
                    </form>
                    <form action={deleteProposal} className="mt-1">
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="code" value={project.code} />
                      <button type="submit" className={btnDanger}>
                        Eliminar propuesta
                      </button>
                    </form>
                  </details>
                </div>
              </div>

              {p.images.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {p.images.map((img) => (
                    <div key={img.id} className="relative group">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.filePath}
                        alt={img.originalName ?? ""}
                        className="h-20 w-20 object-cover rounded border border-slate-200"
                      />
                      <form action={deleteProposalImage} className="absolute -top-1.5 -right-1.5">
                        <input type="hidden" name="id" value={img.id} />
                        <input type="hidden" name="proposalId" value={p.id} />
                        <input type="hidden" name="code" value={project.code} />
                        <button
                          type="submit"
                          className="bg-white border border-slate-300 rounded-full w-4 h-4 text-[9px] leading-none text-rose-600 shadow-sm"
                          title="Eliminar imagen"
                        >
                          ×
                        </button>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {project.proposals.length === 0 && (
            <div className="text-sm text-slate-400">Sin propuestas de inversión.</div>
          )}
        </div>
      </section>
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
  const borderColor = tone === "bad" ? "border-l-rose-500" : tone === "good" ? "border-l-emerald-500" : "border-l-teal-400";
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
