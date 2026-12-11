import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

export default async function ProposalPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const proposal = await prisma.investmentProposal.findUnique({
    where: { id },
    include: { project: true, images: { orderBy: { order: "asc" } } },
  });

  if (!proposal) notFound();

  return (
    <div className="max-w-3xl mx-auto p-8 bg-white text-slate-800">
      <div className="flex justify-end mb-6 print:hidden">
        <PrintButton />
      </div>

      <div className="text-xs text-slate-400 font-mono mb-1">{proposal.project.code}</div>
      <h1 className="text-2xl font-bold mb-1">{proposal.title}</h1>
      <div className="text-sm text-slate-500 mb-8">
        {proposal.project.projectName}
        {proposal.project.site ? ` · ${proposal.project.site}` : ""}
      </div>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-2">
        Justificación
      </h2>
      <p className="whitespace-pre-wrap text-sm leading-relaxed mb-8">{proposal.justification}</p>

      {proposal.images.length > 0 && (
        <>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-2">
            Imágenes / Cotizaciones
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {proposal.images.map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.id}
                src={img.filePath}
                alt={img.originalName ?? ""}
                className="w-full h-56 object-contain rounded border border-slate-200 bg-slate-50"
                style={{ breakInside: "avoid" }}
              />
            ))}
          </div>
        </>
      )}

      <div className="mt-10 text-[10px] text-slate-400">
        Generado {new Date().toLocaleDateString("es-PA")}
      </div>
    </div>
  );
}
