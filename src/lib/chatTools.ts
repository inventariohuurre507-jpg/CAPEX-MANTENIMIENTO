import { z } from "zod";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { prisma } from "@/lib/prisma";
import {
  plannedEndWeek,
  actualEndWeek,
  projectProgress,
  currentStage,
  currentStageEndWeek,
  currentWeekNumber,
  weekToDate,
  capitalTotals,
  advanceDelayDays,
  maintenanceProgress,
  maintenancePlannedEnd,
  maintenanceActualEnd,
  maintenanceWorstDelay,
} from "@/lib/calc";

// All tools here are read-only: they only query the database, never write.

const listCapexProjects = betaZodTool({
  name: "list_capex_projects",
  description:
    "Lista proyectos CAPEX con su código, nombre, año, site, categoría y status. Filtro opcional por status.",
  inputSchema: z.object({
    status: z.enum(["UPCOMING", "ONGOING", "CLOSED"]).optional(),
  }),
  run: async ({ status }) => {
    const projects = await prisma.capexProject.findMany({
      where: status ? { projectStatus: status } : undefined,
      orderBy: [{ capexYear: "desc" }, { capexCode: "asc" }],
    });
    return JSON.stringify(
      projects.map((p) => ({
        capexCode: p.capexCode,
        projectName: p.projectName,
        year: p.capexYear,
        site: p.site,
        category: p.category,
        status: p.projectStatus,
      }))
    );
  },
});

const getCapexProject = betaZodTool({
  name: "get_capex_project",
  description:
    "Detalle completo de un proyecto CAPEX por su código: progreso, fase actual, semana en la que se " +
    "espera terminar la fase actual (currentStageEndWeek/currentStageEndDate), fechas plan vs real, " +
    "avance/atraso, budget, actual expense, % ejecución, y su último registro financiero (ahorro/payback).",
  inputSchema: z.object({ capexCode: z.string() }),
  run: async ({ capexCode }) => {
    const project = await prisma.capexProject.findUnique({
      where: { capexCode },
      include: {
        phases: { include: { activities: true } },
        activities: true,
        capitalEntries: true,
        financials: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (!project) return JSON.stringify({ error: `No existe proyecto CAPEX con código ${capexCode}` });

    const plannedEnd = plannedEndWeek(project.activities);
    const actualEnd = actualEndWeek(project.activities);
    const currentWeek = currentWeekNumber(project.capexYear);
    const plannedEndDate = plannedEnd != null ? weekToDate(project.capexYear, plannedEnd) : null;
    const actualEndDate = actualEnd != null ? weekToDate(project.capexYear, actualEnd) : null;
    const { budgetUsd, actualExpenseUsd, executionPct } = capitalTotals(project.capitalEntries);
    const financial = project.financials[0];

    const stageEndWeek = currentStageEndWeek(project.phases, currentWeek);
    const stageEndDate = stageEndWeek != null ? weekToDate(project.capexYear, stageEndWeek) : null;

    return JSON.stringify({
      capexCode: project.capexCode,
      projectName: project.projectName,
      site: project.site,
      year: project.capexYear,
      category: project.category,
      status: project.projectStatus,
      progressPct: Math.round(projectProgress(project.activities, "actualProgress", currentWeek)),
      currentStage: currentStage(project.phases, currentWeek),
      currentStageEndWeek: stageEndWeek,
      currentStageEndDate: stageEndDate?.toISOString().slice(0, 10) ?? null,
      plannedEndDate: plannedEndDate?.toISOString().slice(0, 10) ?? null,
      actualEndDate: actualEndDate?.toISOString().slice(0, 10) ?? null,
      advanceDelayDays: advanceDelayDays(plannedEndDate, actualEndDate),
      budgetUsd,
      actualExpenseUsd,
      executionPct: Math.round(executionPct),
      estimatedSaving: financial?.estimatedSaving != null ? Number(financial.estimatedSaving) : null,
      estimatedPayback: financial
        ? `${financial.estimatedPaybackValue ?? "?"} ${financial.paybackUnit.toLowerCase()}`
        : null,
      actualSaving: financial?.actualSaving != null ? Number(financial.actualSaving) : null,
      actualPayback: financial
        ? `${financial.actualPaybackValue ?? "?"} ${financial.paybackUnit.toLowerCase()}`
        : null,
      comments: project.comments,
    });
  },
});

const listMaintenanceProjects = betaZodTool({
  name: "list_maintenance_projects",
  description:
    "Lista proyectos de mejora de mantenimiento con su código, nombre, año, site, categoría y status. Filtro opcional por status.",
  inputSchema: z.object({
    status: z.enum(["UPCOMING", "ONGOING", "CLOSED"]).optional(),
  }),
  run: async ({ status }) => {
    const projects = await prisma.maintenanceProject.findMany({
      where: status ? { projectStatus: status } : undefined,
      orderBy: [{ year: "desc" }, { code: "asc" }],
    });
    return JSON.stringify(
      projects.map((p) => ({
        code: p.code,
        projectName: p.projectName,
        year: p.year,
        site: p.site,
        category: p.category,
        status: p.projectStatus,
      }))
    );
  },
});

const getMaintenanceProject = betaZodTool({
  name: "get_maintenance_project",
  description:
    "Detalle completo de un proyecto de mantenimiento por su código: progreso, fechas plan vs real, avance/atraso, costos por proveedor (real vs local equivalente) y último registro financiero.",
  inputSchema: z.object({ code: z.string() }),
  run: async ({ code }) => {
    const project = await prisma.maintenanceProject.findUnique({
      where: { code },
      include: {
        activities: true,
        providers: true,
        financials: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (!project) return JSON.stringify({ error: `No existe proyecto de mantenimiento con código ${code}` });

    const plannedEnd = maintenancePlannedEnd(project.activities);
    const actualEnd = maintenanceActualEnd(project.activities);
    const financial = project.financials[0];

    return JSON.stringify({
      code: project.code,
      projectName: project.projectName,
      site: project.site,
      year: project.year,
      category: project.category,
      status: project.projectStatus,
      progressPct: Math.round(maintenanceProgress(project.activities)),
      plannedEndDate: plannedEnd?.toISOString().slice(0, 10) ?? null,
      actualEndDate: actualEnd?.toISOString().slice(0, 10) ?? null,
      advanceDelayDays: maintenanceWorstDelay(project.activities),
      providers: project.providers.map((p) => ({
        providerName: p.providerName,
        actualCost: Number(p.actualCost),
        isForeignManufacture: p.isForeignManufacture,
        localEquivalentCost: p.localEquivalentCost != null ? Number(p.localEquivalentCost) : null,
        difference:
          p.localEquivalentCost != null ? Number(p.actualCost) - Number(p.localEquivalentCost) : null,
      })),
      estimatedSaving: financial?.estimatedSaving != null ? Number(financial.estimatedSaving) : null,
      estimatedPayback: financial
        ? `${financial.estimatedPaybackValue ?? "?"} ${financial.paybackUnit.toLowerCase()}`
        : null,
      actualSaving: financial?.actualSaving != null ? Number(financial.actualSaving) : null,
      actualPayback: financial
        ? `${financial.actualPaybackValue ?? "?"} ${financial.paybackUnit.toLowerCase()}`
        : null,
      comments: project.comments,
    });
  },
});

const getPortfolioTotals = betaZodTool({
  name: "get_portfolio_totals",
  description:
    "Totales agregados de todo el portafolio: cantidad de proyectos CAPEX y de mantenimiento por status (Upcoming/Ongoing/Closed), y suma de budget/actual expense CAPEX por status.",
  inputSchema: z.object({}),
  run: async () => {
    const capexProjects = await prisma.capexProject.findMany({ include: { capitalEntries: true } });
    const maintenanceProjects = await prisma.maintenanceProject.findMany();

    const byStatus = (status: string) => {
      const rows = capexProjects.filter((p) => p.projectStatus === status);
      const totals = rows.reduce(
        (acc, p) => {
          const { budgetUsd, actualExpenseUsd } = capitalTotals(p.capitalEntries);
          acc.budgetUsd += budgetUsd;
          acc.actualExpenseUsd += actualExpenseUsd;
          return acc;
        },
        { budgetUsd: 0, actualExpenseUsd: 0 }
      );
      return { count: rows.length, ...totals };
    };

    return JSON.stringify({
      capex: {
        UPCOMING: byStatus("UPCOMING"),
        ONGOING: byStatus("ONGOING"),
        CLOSED: byStatus("CLOSED"),
      },
      maintenance: {
        UPCOMING: maintenanceProjects.filter((p) => p.projectStatus === "UPCOMING").length,
        ONGOING: maintenanceProjects.filter((p) => p.projectStatus === "ONGOING").length,
        CLOSED: maintenanceProjects.filter((p) => p.projectStatus === "CLOSED").length,
      },
    });
  },
});

export const chatTools = [
  listCapexProjects,
  getCapexProject,
  listMaintenanceProjects,
  getMaintenanceProject,
  getPortfolioTotals,
];
