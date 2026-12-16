"use server";

import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { str, optStr, num, optDate, checked } from "@/lib/form";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// ---------------------------------------------------------------------------
// Project
// ---------------------------------------------------------------------------

export async function createMaintenanceProject(formData: FormData) {
  const code = str(formData, "code");
  try {
    await prisma.maintenanceProject.create({
      data: {
        code,
        projectName: str(formData, "projectName"),
        site: optStr(formData, "site"),
        year: formData.get("year") ? num(formData, "year") : null,
        category: optStr(formData, "category"),
        projectStatus: str(formData, "projectStatus") as never,
        owner: optStr(formData, "owner"),
        targetEndDate: optDate(formData, "targetEndDate"),
        comments: optStr(formData, "comments"),
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      redirect("/maintenance?createCodeError=1");
    }
    throw e;
  }
  revalidatePath("/maintenance");
  revalidatePath("/dashboard/maintenance");
  redirect(`/maintenance/${encodeURIComponent(code)}`);
}

export async function updateMaintenanceProject(formData: FormData) {
  const id = str(formData, "id");
  const currentCode = str(formData, "currentCode");
  const code = str(formData, "code");

  try {
    await prisma.maintenanceProject.update({
      where: { id },
      data: {
        code,
        projectName: str(formData, "projectName"),
        site: optStr(formData, "site"),
        year: formData.get("year") ? num(formData, "year") : null,
        category: optStr(formData, "category"),
        projectStatus: str(formData, "projectStatus") as never,
        owner: optStr(formData, "owner"),
        targetEndDate: optDate(formData, "targetEndDate"),
        comments: optStr(formData, "comments"),
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      redirect(`/maintenance/${encodeURIComponent(currentCode)}?codeError=1`);
    }
    throw e;
  }

  revalidatePath("/maintenance");
  revalidatePath(`/maintenance/${encodeURIComponent(currentCode)}`);
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
  revalidatePath("/dashboard/maintenance");
  if (code !== currentCode) {
    redirect(`/maintenance/${encodeURIComponent(code)}`);
  }
}

export async function deleteMaintenanceProject(formData: FormData) {
  const id = str(formData, "id");
  await prisma.maintenanceProject.delete({ where: { id } });
  revalidatePath("/maintenance");
  revalidatePath("/dashboard/maintenance");
  redirect("/maintenance");
}

// Called directly from the board view's drag-and-drop (not a <form> submit),
// so it only touches projectStatus — the rest of updateMaintenanceProject's
// fields aren't available in that context.
export async function moveMaintenanceProjectStatus(id: string, projectStatus: string) {
  await prisma.maintenanceProject.update({
    where: { id },
    data: { projectStatus: projectStatus as never },
  });
  revalidatePath("/maintenance");
  revalidatePath("/dashboard/maintenance");
}

// ---------------------------------------------------------------------------
// Activity (Gantt)
// ---------------------------------------------------------------------------

export async function createMaintenanceActivity(formData: FormData) {
  const code = str(formData, "code");
  await prisma.maintenanceActivity.create({
    data: {
      projectId: str(formData, "projectId"),
      name: str(formData, "name"),
      order: num(formData, "order"),
      owner: optStr(formData, "owner"),
      plannedStart: optDate(formData, "plannedStart"),
      plannedEnd: optDate(formData, "plannedEnd"),
      actualStart: optDate(formData, "actualStart"),
      actualEnd: optDate(formData, "actualEnd"),
    },
  });
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
  revalidatePath("/dashboard/maintenance");
}

export async function updateMaintenanceActivity(formData: FormData) {
  const code = str(formData, "code");
  await prisma.maintenanceActivity.update({
    where: { id: str(formData, "id") },
    data: {
      name: str(formData, "name"),
      order: num(formData, "order"),
      owner: optStr(formData, "owner"),
      plannedStart: optDate(formData, "plannedStart"),
      plannedEnd: optDate(formData, "plannedEnd"),
      actualStart: optDate(formData, "actualStart"),
      actualEnd: optDate(formData, "actualEnd"),
    },
  });
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
  revalidatePath("/dashboard/maintenance");
}

export async function deleteMaintenanceActivity(formData: FormData) {
  const code = str(formData, "code");
  await prisma.maintenanceActivity.delete({ where: { id: str(formData, "id") } });
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
  revalidatePath("/dashboard/maintenance");
}

// ---------------------------------------------------------------------------
// Provider cost (foreign vs local)
// ---------------------------------------------------------------------------

export async function createProviderCost(formData: FormData) {
  const code = str(formData, "code");
  await prisma.maintenanceProviderCost.create({
    data: {
      projectId: str(formData, "projectId"),
      providerName: str(formData, "providerName"),
      actualCost: num(formData, "actualCost"),
      isForeignManufacture: checked(formData, "isForeignManufacture"),
      localEquivalentCost: formData.get("localEquivalentCost")
        ? num(formData, "localEquivalentCost")
        : null,
      notes: optStr(formData, "notes"),
    },
  });
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
}

export async function updateProviderCost(formData: FormData) {
  const code = str(formData, "code");
  await prisma.maintenanceProviderCost.update({
    where: { id: str(formData, "id") },
    data: {
      providerName: str(formData, "providerName"),
      actualCost: num(formData, "actualCost"),
      isForeignManufacture: checked(formData, "isForeignManufacture"),
      localEquivalentCost: formData.get("localEquivalentCost")
        ? num(formData, "localEquivalentCost")
        : null,
      notes: optStr(formData, "notes"),
    },
  });
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
}

export async function deleteProviderCost(formData: FormData) {
  const code = str(formData, "code");
  await prisma.maintenanceProviderCost.delete({ where: { id: str(formData, "id") } });
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
}

// ---------------------------------------------------------------------------
// Investment proposals (justification + photos, printable to PDF)
// ---------------------------------------------------------------------------

const UPLOADS_ROOT = path.join(process.cwd(), "public", "uploads", "proposals");

async function saveProposalImages(proposalId: string, files: File[]) {
  const withContent = files.filter((f) => f instanceof File && f.size > 0);
  if (withContent.length === 0) return [];
  const dir = path.join(UPLOADS_ROOT, proposalId);
  await fs.mkdir(dir, { recursive: true });
  const saved: { filePath: string; originalName: string }[] = [];
  for (const file of withContent) {
    const ext = path.extname(file.name) || "";
    const filename = `${randomUUID()}${ext}`;
    await fs.writeFile(path.join(dir, filename), Buffer.from(await file.arrayBuffer()));
    saved.push({ filePath: `/uploads/proposals/${proposalId}/${filename}`, originalName: file.name });
  }
  return saved;
}

export async function createProposal(formData: FormData) {
  const code = str(formData, "code");
  const projectId = str(formData, "projectId");

  const proposal = await prisma.investmentProposal.create({
    data: {
      projectId,
      title: str(formData, "title"),
      justification: str(formData, "justification"),
    },
  });

  const files = formData.getAll("images") as File[];
  const saved = await saveProposalImages(proposal.id, files);
  if (saved.length > 0) {
    await prisma.proposalImage.createMany({
      data: saved.map((s, i) => ({
        proposalId: proposal.id,
        filePath: s.filePath,
        originalName: s.originalName,
        order: i,
      })),
    });
  }

  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
}

export async function updateProposal(formData: FormData) {
  const id = str(formData, "id");
  const code = str(formData, "code");

  await prisma.investmentProposal.update({
    where: { id },
    data: {
      title: str(formData, "title"),
      justification: str(formData, "justification"),
    },
  });

  const files = formData.getAll("images") as File[];
  const saved = await saveProposalImages(id, files);
  if (saved.length > 0) {
    const existingCount = await prisma.proposalImage.count({ where: { proposalId: id } });
    await prisma.proposalImage.createMany({
      data: saved.map((s, i) => ({
        proposalId: id,
        filePath: s.filePath,
        originalName: s.originalName,
        order: existingCount + i,
      })),
    });
  }

  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
  revalidatePath(`/maintenance/proposals/${id}/print`);
}

export async function deleteProposal(formData: FormData) {
  const id = str(formData, "id");
  const code = str(formData, "code");
  await prisma.investmentProposal.delete({ where: { id } });
  await fs.rm(path.join(UPLOADS_ROOT, id), { recursive: true, force: true }).catch(() => {});
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
}

export async function deleteProposalImage(formData: FormData) {
  const id = str(formData, "id");
  const code = str(formData, "code");
  const proposalId = str(formData, "proposalId");
  const image = await prisma.proposalImage.delete({ where: { id } });
  await fs.unlink(path.join(process.cwd(), "public", image.filePath)).catch(() => {});
  revalidatePath(`/maintenance/${encodeURIComponent(code)}`);
  revalidatePath(`/maintenance/proposals/${proposalId}/print`);
}
