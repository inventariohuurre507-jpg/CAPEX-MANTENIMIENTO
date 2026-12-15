import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatUsd, formatPct, formatDate } from "@/lib/format";
import { capitalTotals } from "@/lib/calc";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

export default async function CapitalFollowUpPrintPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  const project = await prisma.capexProject.findUnique({
    where: { capexCode: decodeURIComponent(code) },
    include: {
      capitalEntries: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!project) notFound();

  const { budgetUsd, actualExpenseUsd, executionPct } = capitalTotals(project.capitalEntries);
  const totalPagado = project.capitalEntries
    .filter((e) => e.expenseStatus === "EXECUTED")
    .reduce((sum, e) => sum + Math.abs(Number(e.amountUsd)), 0);

  return (
    <div className="max-w-4xl mx-auto p-8 bg-white text-slate-800">
      <div className="flex justify-end mb-6 print:hidden">
        <PrintButton />
      </div>

      <div className="text-xs text-slate-400 font-mono mb-1">{project.capexCode}</div>
      <h1 className="text-2xl font-bold mb-1">Capital Follow Up</h1>
      <div className="text-sm text-slate-500 mb-8">{project.projectName}</div>

      <div className="grid grid-cols-4 gap-3 mb-8">
        <SummaryBox label="Budget" value={formatUsd(budgetUsd)} />
        <SummaryBox label="Actual Expense" value={formatUsd(actualExpenseUsd)} />
        <SummaryBox label="Budget disponible" value={formatUsd(budgetUsd - actualExpenseUsd)} />
        <SummaryBox label="Ejecución" value={formatPct(executionPct)} />
      </div>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-2">
        Detalle de registros
      </h2>
      <table className="w-full text-sm mb-4">
        <thead>
          <tr className="border-b text-left text-xs text-slate-500">
            <th className="py-1 pr-2">Concepto</th>
            <th className="py-1 pr-2">Proveedor</th>
            <th className="py-1 pr-2">PO</th>
            <th className="py-1 pr-2">Expense</th>
            <th className="py-1 pr-2">PO Status</th>
            <th className="py-1 pr-2">Fecha pago</th>
            <th className="py-1 pr-2 text-right">Monto</th>
          </tr>
        </thead>
        <tbody>
          {project.capitalEntries.map((e) => (
            <tr key={e.id} className="border-b last:border-0">
              <td className="py-1 pr-2">{e.concept}</td>
              <td className="py-1 pr-2">{e.provider ?? "—"}</td>
              <td className="py-1 pr-2">{e.purchaseOrder ?? "—"}</td>
              <td className="py-1 pr-2">{e.expenseStatus}</td>
              <td className="py-1 pr-2">{e.poStatus ?? "—"}</td>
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
          {project.capitalEntries.length === 0 && (
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-400">
                Sin registros.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="flex justify-end">
        <div className="text-right">
          <div className="text-xs text-slate-500 uppercase tracking-wide">Total pagado (EXECUTED)</div>
          <div className="text-lg font-bold">{formatUsd(totalPagado)}</div>
        </div>
      </div>

      <div className="mt-10 text-[10px] text-slate-400">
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
