import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { createCapexProject } from "./actions";
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL } from "@/lib/constants";
import { input, label, btn, btnGhost, card, th, td } from "@/lib/ui";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function CapexListPage() {
  const projects = await prisma.capexProject.findMany({
    orderBy: [{ capexYear: "desc" }, { capexCode: "asc" }],
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">
          <span className="inline-block w-1.5 h-5 rounded-full bg-indigo-600 align-middle mr-2" />
          Proyectos CAPEX
        </h1>
        <Link href="/capex/capital-follow-up/print" className={btnGhost + " text-xs"}>
          PDF Capital Follow Up (Todos)
        </Link>
      </div>

      <div className={card}>
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className={th}>CAPEX Code</th>
              <th className={th}>Nombre</th>
              <th className={th}>Año</th>
              <th className={th}>Site</th>
              <th className={th}>Categoría</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-indigo-50/40 transition">
                <td className={td}>
                  <Link
                    href={`/capex/${encodeURIComponent(p.capexCode)}`}
                    className="font-medium text-indigo-700 hover:underline"
                  >
                    {p.capexCode}
                  </Link>
                </td>
                <td className={td}>{p.projectName}</td>
                <td className={td}>{p.capexYear}</td>
                <td className={td}>{p.site}</td>
                <td className={td}>{p.category ?? "—"}</td>
                <td className={td}>
                  <StatusBadge status={p.projectStatus} />
                </td>
              </tr>
            ))}
            {projects.length === 0 && (
              <tr>
                <td className={td} colSpan={6}>
                  Sin proyectos todavía.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className={card}>
        <h2 className="font-semibold mb-3 text-slate-800">Nuevo proyecto CAPEX</h2>
        <form action={createCapexProject} className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className={label}>CAPEX Code</label>
            <input name="capexCode" required className={input} />
          </div>
          <div className="col-span-2">
            <label className={label}>Nombre del proyecto</label>
            <input name="projectName" required className={input} />
          </div>
          <div>
            <label className={label}>Año</label>
            <input name="capexYear" type="number" required className={input} defaultValue={new Date().getFullYear()} />
          </div>
          <div>
            <label className={label}>Site</label>
            <input name="site" required className={input} />
          </div>
          <div>
            <label className={label}>Categoría</label>
            <input name="category" placeholder="Quality, Efficiency..." className={input} />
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
          <div>
            <label className={label}>Fecha inicio (kickoff)</label>
            <input name="startDate" type="date" className={input} />
          </div>
          <div className="col-span-2 md:col-span-4">
            <label className={label}>Comentarios</label>
            <input name="comments" className={input} />
          </div>
          <div className="col-span-2 md:col-span-4">
            <button type="submit" className={btn}>
              Crear proyecto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
