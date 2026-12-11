/**
 * One-time import of existing CAPEX Excel files into the app's database.
 *
 * Sources (must exist at these paths, edit SOURCE_DIR if you moved them):
 *   - "Project Schedule - Capex 2026.xlsx" -> Module 1 (phases/activities per project)
 *   - "Capex Budget Follow-Up.xlsx" ("CAPEX details" sheet) -> Module 4 (capital ledger)
 *   - "CAPEX tracker report - Hurre Panama (003).xlsx" -> project status/category/payback
 *
 * Run with: node scripts/import-capex.js
 * Safe to re-run: it skips any CAPEX code that already exists in the database.
 */

const path = require("path");
const XLSX = require("xlsx");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const SOURCE_DIR = "C:\\Users\\asist.prod\\OneDrive - Huurre Panamá, S.A\\Documentos\\CAPEX";
const SCHEDULE_FILE = "Project Schedule - Capex 2026.xlsx";
const BUDGET_FILE = "Capex Budget Follow-Up.xlsx";

// Manual mapping: CAPEX code -> project status / category / schedule sheet name /
// payback data, taken from "CAPEX tracker report - Hurre Panama (003).xlsx"
// (that report doesn't have a machine-friendly code column, only project names,
// so this table was built once by cross-referencing it against "CAPEX details").
const CODE_META = {
  "35859": {
    status: "CLOSED",
    category: "Quality",
    sheet: "Planificador PANEL PRINTER",
    estPayback: 0.5,
    actPayback: 1.4,
    actualSaving: 3014,
    comments: null,
  },
  "35860": {
    status: "CLOSED",
    category: "Efficiency",
    sheet: "Planificador IN LINE  SLITTER",
    estPayback: 0.3,
    actPayback: 0,
    actualSaving: 0,
    comments: "Equiment working, next modification guides.",
  },
  "35753": {
    status: "ONGOING",
    category: "Efficiency",
    sheet: "Planificador NEW CHILLER",
    estPayback: 0.5,
    actPayback: 0,
    actualSaving: 0,
    comments: "Waiting start up by the supplier from Colombia",
  },
  "35862": {
    status: "ONGOING",
    category: "Efficiency",
    sheet: "Planificador de TRIM SHOP",
    estPayback: 1.4,
    actPayback: 0,
    actualSaving: 0,
    comments: "Waiting for delivery at W37",
  },
  "36208": {
    status: "ONGOING",
    category: "Reliability",
    sheet: "Planificador FORKLIFT 10 TON SP",
    estPayback: 1.3,
    actPayback: 0,
    actualSaving: 0,
    comments: "Manufacturing problems with stock spare parts.",
  },
  "36568": {
    status: "ONGOING",
    category: "Efficiency",
    sheet: "Planificador FORKLIFT  10T ",
    estPayback: 1.08,
    actPayback: 0,
    actualSaving: 0,
    comments: "The supplier gonna send it W33",
  },
  "35777": {
    status: "ONGOING",
    category: "Efficiency",
    sheet: "Planificador FORKLIFT  3T",
    estPayback: 1.3,
    actPayback: 0,
    actualSaving: 0,
    comments: "The supplier gonna send it W33",
  },
  "36803": {
    status: "ONGOING",
    category: "Quality",
    sheet: "Planificador de LAB",
    estPayback: 1.08,
    actPayback: 0,
    actualSaving: 0,
    comments: "We are using the due date to the latest equipment",
  },
  "36804": {
    status: "CLOSED",
    category: "Reliability",
    sheet: "Planificador de SMART PIPE",
    estPayback: 1.11,
    actPayback: 0,
    actualSaving: 0,
    comments: "Payback start on September with the data of August",
  },
  "36805": {
    status: "ONGOING",
    category: "Quality",
    sheet: "Planificador de SIDEBLOCKS",
    estPayback: 1.1,
    actPayback: 0,
    actualSaving: 0,
    comments: "The ETA is for the W37",
  },
  "36897": {
    status: "CLOSED",
    category: "Efficiency",
    sheet: "Planificador de SELF CONTAINED ",
    estPayback: null,
    actPayback: null,
    actualSaving: null,
    comments: null,
  },
};

const EXPENSE_STATUS_MAP = {
  BUDGET: "BUDGET",
  EXECUTED: "EXECUTED",
  COMMITTED: "COMMITTED",
};

const PO_STATUS_MAP = {
  OPEN: "OPEN",
  CLOSED: "CLOSED",
};

function parseUsd(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s === "" || s.toUpperCase() === "N/A") return null;
  if (/^\$?\s*-\s*$/.test(s)) return 0;
  const neg = /\(.*\)/.test(s) || /^-/.test(s) || /^\$?\s*-/.test(s);
  const digits = s.replace(/[^0-9.]/g, "");
  if (digits === "") return 0;
  const num = parseFloat(digits);
  return neg ? -num : num;
}

function parsePct(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s === "" || s.toUpperCase() === "N/A") return null;
  const n = parseFloat(s.replace("%", ""));
  return Number.isNaN(n) ? null : n;
}

function parseWeek(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s === "") return null;
  const n = parseInt(s, 10);
  return Number.isNaN(n) ? null : n;
}

function parseUsDate(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s || s.toUpperCase() === "TBD" || s.toUpperCase() === "N/A") return null;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  const [, mm, dd, yy] = m;
  const year = yy.length === 2 ? 2000 + parseInt(yy, 10) : parseInt(yy, 10);
  return new Date(year, parseInt(mm, 10) - 1, parseInt(dd, 10));
}

function readSheetRows(filePath, sheetName) {
  const wb = XLSX.readFile(filePath, { cellDates: true });
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error(`Sheet "${sheetName}" not found in ${filePath}`);
  return XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: false });
}

// ---------------------------------------------------------------------------
// Module 1: parse phases + activities from a "Planificador ..." sheet
// ---------------------------------------------------------------------------
function parseSchedule(rows) {
  const headerIdx = rows.findIndex((r) => r && r[1] === "ACTIVITY");
  if (headerIdx === -1) return [];

  const phases = [];
  let currentPhase = null;
  let phaseOrder = 0;
  let activityOrder = 0;

  for (let i = headerIdx + 2; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const isFullyBlank = [1, 3, 4, 5, 6, 7, 8].every((c) => row[c] == null || row[c] === "");
    if (isFullyBlank) break;

    if (row[1] == null || row[1] === "") continue;

    if (row[3] == null || row[3] === "") {
      currentPhase = { name: String(row[1]).trim(), order: phaseOrder++, activities: [] };
      activityOrder = 0;
      phases.push(currentPhase);
      continue;
    }

    if (!currentPhase) {
      currentPhase = { name: "General", order: phaseOrder++, activities: [] };
      phases.push(currentPhase);
    }

    currentPhase.activities.push({
      name: String(row[1]).trim(),
      order: activityOrder++,
      plannedStartWeek: parseWeek(row[3]) ?? 0,
      plannedDurationWeeks: parseWeek(row[4]) ?? 1,
      plannedProgress: parsePct(row[5]) ?? 0,
      actualStartWeek: parseWeek(row[6]),
      actualDurationWeeks: parseWeek(row[7]),
      actualProgress: parsePct(row[8]) ?? 0,
    });
  }

  return phases;
}

// ---------------------------------------------------------------------------
// Module 4: parse the capital ledger from "CAPEX details"
// ---------------------------------------------------------------------------
function parseCapitalDetails(rows) {
  const byCode = new Map();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[1]) continue;
    const code = String(r[1]).trim();
    if (!byCode.has(code)) {
      byCode.set(code, {
        projectName: String(r[0] ?? "").trim(),
        capexYear: parseInt(r[2], 10) || new Date().getFullYear(),
        site: String(r[4] ?? "").trim() || "PANAMA",
        entries: [],
      });
    }
    const project = byCode.get(code);
    const expenseStatusRaw = String(r[9] ?? "").trim().toUpperCase();
    const poStatusRaw = String(r[10] ?? "").trim().toUpperCase();
    const ledgerStatusRaw = String(r[3] ?? "").trim().toUpperCase();
    project.entries.push({
      concept: String(r[5] ?? "").trim() || "(sin concepto)",
      provider: r[6] ? String(r[6]).trim() : null,
      purchaseOrder: r[7] ? String(r[7]).trim() : null,
      amountUsd: parseUsd(r[8]) ?? 0,
      expenseStatus: EXPENSE_STATUS_MAP[expenseStatusRaw] ?? "BUDGET",
      ledgerStatus: ledgerStatusRaw === "CLOSED" ? "CLOSED" : "OPEN",
      poStatus: PO_STATUS_MAP[poStatusRaw] ?? null,
      paymentDate: parseUsDate(r[11]),
      comments: r[12] ? String(r[12]).trim() : null,
    });
  }
  return byCode;
}

async function main() {
  const scheduleWbPath = path.join(SOURCE_DIR, SCHEDULE_FILE);
  const budgetWbPath = path.join(SOURCE_DIR, BUDGET_FILE);

  const detailsRows = readSheetRows(budgetWbPath, "CAPEX details");
  const projectsByCode = parseCapitalDetails(detailsRows);

  let created = 0;
  let skipped = 0;

  for (const [code, data] of projectsByCode) {
    const existing = await prisma.capexProject.findUnique({ where: { capexCode: code } });
    if (existing) {
      console.log(`- ${code} (${data.projectName}) ya existe, se omite.`);
      skipped++;
      continue;
    }

    const meta = CODE_META[code] ?? {};
    const project = await prisma.capexProject.create({
      data: {
        capexCode: code,
        projectName: data.projectName,
        capexYear: data.capexYear,
        site: data.site,
        category: meta.category ?? null,
        projectStatus: meta.status ?? "ONGOING",
        // Schedule weeks are week-of-year numbers for capexYear, so Jan 1 of
        // that year is the correct baseline to convert them to calendar dates.
        startDate: new Date(data.capexYear, 0, 1),
      },
    });

    if (data.entries.length > 0) {
      await prisma.capitalEntry.createMany({
        data: data.entries.map((e) => ({ ...e, capexProjectId: project.id })),
      });
    }

    if (meta.sheet) {
      const scheduleRows = readSheetRows(scheduleWbPath, meta.sheet);
      const phases = parseSchedule(scheduleRows);
      for (const phase of phases) {
        const createdPhase = await prisma.capexPhase.create({
          data: { projectId: project.id, name: phase.name, order: phase.order },
        });
        if (phase.activities.length > 0) {
          await prisma.capexActivity.createMany({
            data: phase.activities.map((a) => ({
              ...a,
              projectId: project.id,
              phaseId: createdPhase.id,
            })),
          });
        }
      }
    }

    if (meta.estPayback != null || meta.actPayback != null || meta.actualSaving != null || meta.comments) {
      await prisma.financialRecord.create({
        data: {
          capexProjectId: project.id,
          estimatedPaybackValue: meta.estPayback,
          actualPaybackValue: meta.actPayback,
          actualSaving: meta.actualSaving,
          paybackUnit: "YEARS",
          notes: meta.comments,
        },
      });
    }

    console.log(`+ ${code} (${data.projectName}): ${data.entries.length} entradas de capital importadas.`);
    created++;
  }

  console.log(`\nListo. Creados: ${created}, omitidos (ya existían): ${skipped}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
