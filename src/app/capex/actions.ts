"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { str, optStr, num, optNum, optDate } from "@/lib/form";
import {
  currentWeekNumber,
  stepProgress,
  isoYearWeekToContinuousWeek,
} from "@/lib/calc";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// ---------------------------------------------------------------------------
// Project
// ---------------------------------------------------------------------------

export async function createCapexProject(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capexProject.create({
    data: {
      capexCode,
      projectName: str(formData, "projectName"),
      capexYear: num(formData, "capexYear"),
      site: str(formData, "site"),
      category: optStr(formData, "category"),
      projectStatus: str(formData, "projectStatus") as never,
      startDate: optDate(formData, "startDate"),
      comments: optStr(formData, "comments"),
    },
  });
  revalidatePath("/capex");
  revalidatePath("/dashboard");
  redirect(`/capex/${encodeURIComponent(capexCode)}`);
}

export async function updateCapexProject(formData: FormData) {
  const id = str(formData, "id");
  const currentCapexCode = str(formData, "currentCapexCode");
  const capexCode = str(formData, "capexCode");

  try {
    await prisma.capexProject.update({
      where: { id },
      data: {
        capexCode,
        projectName: str(formData, "projectName"),
        capexYear: num(formData, "capexYear"),
        site: str(formData, "site"),
        category: optStr(formData, "category"),
        projectStatus: str(formData, "projectStatus") as never,
        startDate: optDate(formData, "startDate"),
        comments: optStr(formData, "comments"),
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      redirect(`/capex/${encodeURIComponent(currentCapexCode)}?codeError=1`);
    }
    throw e;
  }

  revalidatePath("/capex");
  revalidatePath(`/capex/${encodeURIComponent(currentCapexCode)}`);
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
  revalidatePath("/dashboard");
  if (capexCode !== currentCapexCode) {
    redirect(`/capex/${encodeURIComponent(capexCode)}`);
  }
}

export async function deleteCapexProject(formData: FormData) {
  const id = str(formData, "id");
  await prisma.capexProject.delete({ where: { id } });
  revalidatePath("/capex");
  revalidatePath("/dashboard");
  redirect("/capex");
}

// ---------------------------------------------------------------------------
// Sub-proyecto (optional grouping of phases within a CAPEX)
// ---------------------------------------------------------------------------

export async function createSubProject(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capexSubProject.create({
    data: {
      projectId: str(formData, "projectId"),
      name: str(formData, "name"),
      order: num(formData, "order"),
    },
  });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
}

export async function updateSubProject(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capexSubProject.update({
    where: { id: str(formData, "id") },
    data: {
      name: str(formData, "name"),
      order: num(formData, "order"),
    },
  });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
}

export async function deleteSubProject(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  // Phases keep existing (onDelete: SetNull) — they just fall back to ungrouped.
  await prisma.capexSubProject.delete({ where: { id: str(formData, "id") } });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
}

// ---------------------------------------------------------------------------
// Phase
// ---------------------------------------------------------------------------

export async function createPhase(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capexPhase.create({
    data: {
      projectId: str(formData, "projectId"),
      subProjectId: optStr(formData, "subProjectId"),
      name: str(formData, "name"),
      order: num(formData, "order"),
    },
  });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
}

export async function updatePhase(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capexPhase.update({
    where: { id: str(formData, "id") },
    data: {
      name: str(formData, "name"),
      order: num(formData, "order"),
      subProjectId: optStr(formData, "subProjectId"),
    },
  });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
}

export async function deletePhase(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capexPhase.delete({ where: { id: str(formData, "id") } });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export async function createActivity(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  const project = await prisma.capexProject.findUnique({ where: { capexCode } });
  const capexYear = project?.capexYear ?? new Date().getFullYear();
  const currentWeek = currentWeekNumber(capexYear);

  const plannedStartYear = num(formData, "plannedStartYear") || capexYear;
  const plannedStartWeek = isoYearWeekToContinuousWeek(
    capexYear,
    plannedStartYear,
    num(formData, "plannedStartWeek")
  );
  const plannedDurationWeeks = num(formData, "plannedDurationWeeks");
  const actualStartWeek = optNum(formData, "actualStartWeek");
  const actualDurationWeeks = optNum(formData, "actualDurationWeeks");

  await prisma.capexActivity.create({
    data: {
      projectId: str(formData, "projectId"),
      phaseId: str(formData, "phaseId"),
      name: str(formData, "name"),
      order: num(formData, "order"),
      plannedStartWeek,
      plannedDurationWeeks,
      plannedProgress: stepProgress(currentWeek, plannedStartWeek, plannedDurationWeeks),
      actualStartWeek,
      actualDurationWeeks,
      actualProgress: stepProgress(currentWeek, actualStartWeek, actualDurationWeeks),
    },
  });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
  revalidatePath("/dashboard");
}

export async function updateActivity(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  const id = str(formData, "id");

  const project = await prisma.capexProject.findUnique({
    where: { capexCode },
    include: {
      phases: { orderBy: { order: "asc" }, include: { activities: { orderBy: { order: "asc" } } } },
    },
  });
  const capexYear = project?.capexYear ?? new Date().getFullYear();
  const currentWeek = currentWeekNumber(capexYear);

  // Full schedule order (phase order, then activity order within phase) — used to
  // figure out which steps come "after" the one being edited, so a duration change
  // here can push their start weeks by the same delta.
  const orderedActivities = (project?.phases ?? []).flatMap((p) => p.activities);
  const editedIndex = orderedActivities.findIndex((a) => a.id === id);
  const before = editedIndex >= 0 ? orderedActivities[editedIndex] : null;
  const following = editedIndex >= 0 ? orderedActivities.slice(editedIndex + 1) : [];

  const plannedStartYear = num(formData, "plannedStartYear") || capexYear;
  const plannedStartWeek = isoYearWeekToContinuousWeek(
    capexYear,
    plannedStartYear,
    num(formData, "plannedStartWeek")
  );
  const plannedDurationWeeks = num(formData, "plannedDurationWeeks");
  const actualStartIsoWeek = optNum(formData, "actualStartWeek");
  const actualStartYear = num(formData, "actualStartYear") || capexYear;
  const actualStartWeek =
    actualStartIsoWeek != null
      ? isoYearWeekToContinuousWeek(capexYear, actualStartYear, actualStartIsoWeek)
      : null;
  const actualDurationWeeks = optNum(formData, "actualDurationWeeks");

  // Cascade by end-week delta, not just duration delta, so moving a start week
  // (without touching duration) also pushes the following steps.
  const plannedDelta = before
    ? plannedStartWeek + plannedDurationWeeks - (before.plannedStartWeek + before.plannedDurationWeeks)
    : 0;
  const oldActualEnd =
    before && before.actualStartWeek != null && before.actualDurationWeeks != null
      ? before.actualStartWeek + before.actualDurationWeeks
      : null;
  const newActualEnd =
    actualStartWeek != null && actualDurationWeeks != null ? actualStartWeek + actualDurationWeeks : null;
  const actualDelta = oldActualEnd != null && newActualEnd != null ? newActualEnd - oldActualEnd : 0;

  await prisma.$transaction([
    prisma.capexActivity.update({
      where: { id },
      data: {
        phaseId: str(formData, "phaseId"),
        name: str(formData, "name"),
        order: num(formData, "order"),
        plannedStartWeek,
        plannedDurationWeeks,
        plannedProgress: stepProgress(currentWeek, plannedStartWeek, plannedDurationWeeks),
        actualStartWeek,
        actualDurationWeeks,
        actualProgress: stepProgress(currentWeek, actualStartWeek, actualDurationWeeks),
      },
    }),
    ...(plannedDelta !== 0 || actualDelta !== 0
      ? following.map((a) => {
          const newPlannedStart = a.plannedStartWeek + plannedDelta;
          const newActualStart = a.actualStartWeek != null ? a.actualStartWeek + actualDelta : a.actualStartWeek;
          return prisma.capexActivity.update({
            where: { id: a.id },
            data: {
              plannedStartWeek: newPlannedStart,
              actualStartWeek: newActualStart,
              plannedProgress: stepProgress(currentWeek, newPlannedStart, a.plannedDurationWeeks),
              actualProgress: stepProgress(currentWeek, newActualStart, a.actualDurationWeeks),
            },
          });
        })
      : []),
  ]);

  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
  revalidatePath("/dashboard");
}

export async function deleteActivity(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capexActivity.delete({ where: { id: str(formData, "id") } });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
  revalidatePath("/dashboard");
}

// ---------------------------------------------------------------------------
// Capital Follow Up (Module 4)
// ---------------------------------------------------------------------------

// Budget lines are the money set aside (positive); Committed/Executed are
// money actually going out (negative) — sign is derived from the status the
// user already has to pick, instead of also trusting them to type +/- on the
// amount, which is exactly how a real "Executed" payment once got typed
// positive and silently inflated Budget instead of counting as expense.
function signedCapitalAmount(expenseStatus: string, rawAmount: number): number {
  return expenseStatus === "BUDGET" ? Math.abs(rawAmount) : -Math.abs(rawAmount);
}

export async function createCapitalEntry(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  const expenseStatus = str(formData, "expenseStatus");
  await prisma.capitalEntry.create({
    data: {
      capexProjectId: str(formData, "capexProjectId"),
      concept: str(formData, "concept"),
      provider: optStr(formData, "provider"),
      purchaseOrder: optStr(formData, "purchaseOrder"),
      amountUsd: signedCapitalAmount(expenseStatus, num(formData, "amountUsd")),
      expenseStatus: expenseStatus as never,
      ledgerStatus: str(formData, "ledgerStatus") as never,
      poStatus: optStr(formData, "poStatus") as never,
      paymentDate: optDate(formData, "paymentDate"),
      comments: optStr(formData, "comments"),
    },
  });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
  revalidatePath("/dashboard");
}

export async function updateCapitalEntry(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  const expenseStatus = str(formData, "expenseStatus");
  await prisma.capitalEntry.update({
    where: { id: str(formData, "id") },
    data: {
      concept: str(formData, "concept"),
      provider: optStr(formData, "provider"),
      purchaseOrder: optStr(formData, "purchaseOrder"),
      amountUsd: signedCapitalAmount(expenseStatus, num(formData, "amountUsd")),
      expenseStatus: expenseStatus as never,
      ledgerStatus: str(formData, "ledgerStatus") as never,
      poStatus: optStr(formData, "poStatus") as never,
      paymentDate: optDate(formData, "paymentDate"),
      comments: optStr(formData, "comments"),
    },
  });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
  revalidatePath("/dashboard");
}

export async function deleteCapitalEntry(formData: FormData) {
  const capexCode = str(formData, "capexCode");
  await prisma.capitalEntry.delete({ where: { id: str(formData, "id") } });
  revalidatePath(`/capex/${encodeURIComponent(capexCode)}`);
  revalidatePath("/dashboard");
}
