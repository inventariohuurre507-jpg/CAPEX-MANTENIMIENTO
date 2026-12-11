"use server";

import { prisma } from "@/lib/prisma";
import { str, optStr, optNum } from "@/lib/form";
import { revalidatePath } from "next/cache";

// A financial record belongs to exactly one of a CAPEX project or a
// Maintenance project. `redirectCode`/`kind` tell us which detail page to
// revalidate after the mutation.

function revalidateOwner(kind: string, code: string) {
  if (kind === "capex") {
    revalidatePath(`/capex/${encodeURIComponent(code)}`);
    revalidatePath("/dashboard");
  } else {
    revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
    revalidatePath("/dashboard/maintenance");
  }
}

export async function createFinancialRecord(formData: FormData) {
  const kind = str(formData, "kind");
  const code = str(formData, "code");
  await prisma.financialRecord.create({
    data: {
      capexProjectId: kind === "capex" ? str(formData, "ownerId") : null,
      maintenanceProjectId: kind === "maintenance" ? str(formData, "ownerId") : null,
      estimatedSaving: optNum(formData, "estimatedSaving"),
      actualSaving: optNum(formData, "actualSaving"),
      paybackUnit: str(formData, "paybackUnit") as never,
      estimatedPaybackValue: optNum(formData, "estimatedPaybackValue"),
      actualPaybackValue: optNum(formData, "actualPaybackValue"),
      notes: optStr(formData, "notes"),
    },
  });
  revalidateOwner(kind, code);
}

export async function updateFinancialRecord(formData: FormData) {
  const kind = str(formData, "kind");
  const code = str(formData, "code");
  await prisma.financialRecord.update({
    where: { id: str(formData, "id") },
    data: {
      estimatedSaving: optNum(formData, "estimatedSaving"),
      actualSaving: optNum(formData, "actualSaving"),
      paybackUnit: str(formData, "paybackUnit") as never,
      estimatedPaybackValue: optNum(formData, "estimatedPaybackValue"),
      actualPaybackValue: optNum(formData, "actualPaybackValue"),
      notes: optStr(formData, "notes"),
    },
  });
  revalidateOwner(kind, code);
}

export async function deleteFinancialRecord(formData: FormData) {
  const kind = str(formData, "kind");
  const code = str(formData, "code");
  await prisma.financialRecord.delete({ where: { id: str(formData, "id") } });
  revalidateOwner(kind, code);
}
