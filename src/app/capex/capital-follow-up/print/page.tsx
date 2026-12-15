import { prisma } from "@/lib/prisma";
import { formatUsd, formatPct, formatDate } from "@/lib/format";
import { capitalTotals } from "@/lib/calc";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

export default async function AllCapexCapitalFollowUpPrintPage() {
  const projects = await prisma.capexProject.findMany({
    orderBy: [{ capexYear: "desc" }, { capexCode: "asc" }],
    include: { capitalEntries: { orderBy: { createdAt: "asc" } } },
  });

  const grandBudget = projects.reduce((sum, p) => sum + capitalTotals(p.capitalEntries).budgetUsd, 0);
  const grandActual = projects.reduce(
    (sum, p) => sum + capitalTotals(p.capitalEntries).actualExpenseUsd,
    0
  );

  return (
    <div className="max-w-5xl mx-auto p-8 bg-white text-slate-800">
      <div className="flex justify-end mb-6 print:hidden">
        <PrintButton />
      </div>

      <h1 className="text-2xl font-bold mb-1">Capital Follow Up — Todos los CAPEX</h1>
      <div className="text-sm text-slate-500 mb-8">{projects.length} proyectos</div>

      <div className="grid grid-cols-3 gap-3 mb-8">
        <SummaryBox label="Budget total" value={formatUsd(grandBudget)} />
        <SummaryBox label="Actual Expense total" value={formatUsd(grandActual)} />
        <SummaryBox label="Budget disponible total" value={formatUsd(grandBudget - grandActual)} />
      </div>

      {projects.map((p) => {
        const { budgetUsd, actualExpenseUsd, executionPct } = capitalTotals(p.capitalEntries);
        return (
          <div key={p.id} className="mb-10" style={{ breakInside: "avoid" }}>
            <div className="flex items-baseline justify-between border-b border-slate-300 pb-1 mb-2">
              <h2 className="text-base font-semibold">
                <span className="text-xs text-slate-400 font-mono mr-2">{p.capexCode}</span>
                {p.projectName}
              </h2>
              <div className="text-xs text-slate-500">
                Budget {formatUsd(budgetUsd)} · Actual {formatUsd(actualExpenseUsd)} · Disponible{" "}
                {formatUsd(budgetUsd - actualExpenseUsd)} · Ejecución {formatPct(executionPct)}
              </div>
            </div>

            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-slate-500">
                  <th className="py-1 pr-2">Concepto</th>
                  <th className="py-1 pr-2">Proveedor</th>
                  <th className="py-1 pr-2">PO</th>
                  <th className="py-1 pr-2">Expense</th>
                  <th className="py-1 pr-2">Fecha pago</th>
                  <th className="py-1 pr-2 text-right">Monto</th>
                </tr>
              </thead>
              <tbody>
                {p.capitalEntries.map((e) => (
                  <tr key={e.id} className="border-b last:border-0">
                    <td className="py-1 pr-2">{e.concept}</td>
                    <td className="py-1 pr-2">{e.provider ?? "—"}</td>
                    <td className="py-1 pr-2">{e.purchaseOrder ?? "—"}</td>
                    <td className="py-1 pr-2">{e.expenseStatus}</td>
                    <td className="py-1 pr-2">{formatDate(e.paymentDate)}</td>
                    <td
                      className={
                        "py-1 pr-2 text-right " +
                        (Number(e.amountUsd) < 0 ? "text-red-600" : "text-emerald-700")
                      }
                    >
                      {formatUsd(Number(e.amountUsd))}
                    </td>
                  </tr>
                ))}
                {p.capitalEntries.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-2 text-center text-slate-400">
                      Sin registros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        );
      })}

      <div className="mt-6 text-[10px] text-slate-400">
        Generado {new Date().toLocaleDateString("es-PA")}
      </div>
    </div>
  );
}

function SummaryBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-slate-200 rounded-md p-3">
      <div className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</div>
      <div className="text-base font-bold">{value}</div>
    </div>
  );
}
