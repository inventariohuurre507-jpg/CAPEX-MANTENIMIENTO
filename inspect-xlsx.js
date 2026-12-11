const XLSX = require("xlsx");
const path = require("path");

const files = [
  "Project Schedule - Capex 2026.xlsx",
  "Capex Budget Follow-Up.xlsx",
  "CAPEX PAYBACKS.xlsx",
  "CAPEX tracker report - Hurre Panama (003).xlsx",
];

const dir = "C:\\Users\\asist.prod\\OneDrive - Huurre Panamá, S.A\\Documentos\\CAPEX";

for (const file of files) {
  const full = path.join(dir, file);
  console.log("\n=================================================");
  console.log("FILE:", file);
  const wb = XLSX.readFile(full, { cellDates: true });
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const range = ws["!ref"];
    console.log(`  --- Sheet: "${sheetName}" (range ${range}) ---`);
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: false });
    // print first 6 rows to see headers
    for (let i = 0; i < Math.min(rows.length, 8); i++) {
      console.log(`    row${i}:`, JSON.stringify(rows[i]).slice(0, 500));
    }
    console.log(`    ... total rows: ${rows.length}`);
  }
}
