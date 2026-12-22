/**
 * One-off import script: migrates the historical multi-sheet Excel model
 * ("SRD/money money.xlsx") into the Prisma/SQLite database as snapshotted
 * MonthlyPeriods (see SRD section 3.1 — historical data isolation).
 *
 * Usage: npm run import-excel
 *
 * Data sources:
 *  - Pemasukan Bulanan   -> IncomeItem (INCOME rows 3-7, DEDUCTION rows 9-19)
 *  - Tabungan            -> BudgetAllocation group TABUNGAN (percentage)
 *  - Rencana Pengeluaran -> BudgetAllocation group PENGELUARAN
 *  - To Do Awal Bulan    -> MonthlyTodo
 *  - Kasbon tabungan     -> InternalLoan (attached to the period of the
 *                           loan date, matched to a TABUNGAN allocation)
 *
 * Percentage values are derived from the snapshotted amounts
 * (amount / netIncome * 100) so the historical IDR amounts are preserved
 * exactly under the SRD allocation formula.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import XLSX from "xlsx";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const XLSX_PATH = path.resolve(__dirname, "../SRD/money money.xlsx");

const prisma = new PrismaClient();

const MONTH_LABEL_RE = /^(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|ags|sep|okt|oct|nov|des|dec)[a-z]*\s+(\d{4})$/i;
const MONTH_NUMBERS = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, ags: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };

/** Excel serial date -> "YYYY-MM" (UTC) */
function serialToMonthYear(serial) {
  if (typeof serial !== "number" || serial < 30000 || serial > 80000) return null;
  const date = new Date(Date.UTC(1970, 0, 1) + Math.round((serial - 25569) * 86400000));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function parseMonthLabel(value) {
  if (typeof value !== "string") return null;
  const match = value.trim().match(MONTH_LABEL_RE);
  if (!match) return null;
  const month = MONTH_NUMBERS[match[1].toLowerCase()];
  if (!month) return null;
  return `${match[2]}-${String(month).padStart(2, "0")}`;
}

/**
 * Build { colIndex -> monthYear } for a sheet.
 * Pass 1: scan headerRow for "Mon YYYY" text labels.
 * Pass 2: fill gaps using date serials in nearby rows (rows 0..3).
 */
function buildMonthMap(ws, headerRow, startCol) {
  const range = XLSX.utils.decode_range(ws["!ref"]);
  const map = {};
  for (let c = startCol; c <= range.e.c; c++) {
    const cell = ws[XLSX.utils.encode_cell({ r: headerRow, c })];
    if (cell && cell.v != null) {
      const label = parseMonthLabel(cell.v);
      if (label) map[c] = label;
    }
  }
  // Gap fill with serials (handles the shifted first-month column).
  for (let c = startCol - 1; c <= range.e.c; c++) {
    if (map[c]) continue;
    for (let r = 0; r <= 3 && r <= range.e.r; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.v != null) {
        const label = serialToMonthYear(cell.v);
        if (label) {
          map[c] = label;
          break;
        }
      }
    }
  }
  return map;
}

function cellValue(ws, r, c) {
  const cell = ws[XLSX.utils.encode_cell({ r, c })];
  if (!cell || cell.v == null) return undefined;
  if (typeof cell.v === "string" && cell.v.trim() === "") return undefined;
  return cell.v;
}

function hasFormula(ws, r, c) {
  const cell = ws[XLSX.utils.encode_cell({ r, c })];
  return Boolean(cell?.f);
}

function round4(value) {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

const wb = XLSX.read(readFileSync(XLSX_PATH), { cellDates: false });

const pemasukan = wb.Sheets["Pemasukan Bulanan"];
const tabungan = wb.Sheets["Tabungan"];
const pengeluaran = wb.Sheets["Rencana Pengeluaran"];
const todoSheet = wb.Sheets["To Do Awal Bulan"];
const kasbon = wb.Sheets["Kasbon tabungan"];

const pemasukanMonths = buildMonthMap(pemasukan, 2, 3); // header at row 3, months from col D
const tabunganMonths = buildMonthMap(tabungan, 3, 4); // header at row 4
const pengeluaranMonths = buildMonthMap(pengeluaran, 3, 4);
const todoMonths = buildMonthMap(todoSheet, 1, 3); // header at row 2 (0-based 1)

const allMonths = new Set([
  ...Object.values(pemasukanMonths),
  ...Object.values(tabunganMonths),
  ...Object.values(pengeluaranMonths),
  ...Object.values(todoMonths),
]);

// ---------- Income / deduction definitions ----------
const INCOME_ROWS = [
  { r: 3, title: "Gaji Mas" },
  { r: 4, title: "Gaji Adek" },
  { r: 5, title: "RDA Mas" },
  { r: 6, title: "Uang Makan" },
  { r: 7, title: "Bonus" },
];
const DEDUCTION_ROWS = [
  { r: 9, title: "Tanggungan Ortu" },
  { r: 10, title: "Tanggungan CC Adek" },
  { r: 11, title: "Tanggungan CC Mas" },
  { r: 12, title: "Tanggungan Lain" },
  { r: 13, title: "Tabungan Jepang" },
  { r: 14, title: "Susu Anak" },
  { r: 15, title: "Transport Kantor" },
  { r: 16, title: "Angsuran KPR" },
  { r: 17, title: "Cicilan Kantor" },
  { r: 18, title: "Pensiun" },
  { r: 19, title: "Sekolah" },
];

// ---------- Allocation definitions ----------
const TABUNGAN_ROWS = [
  { r: 4, title: "Tabungan Anak" },
  { r: 5, title: "Tabungan Hari Tua" },
  { r: 6, title: "Tabungan Kesehatan" },
  { r: 7, title: "Tabungan Wisata" },
  { r: 8, title: "Tabungan Rumah" },
  { r: 9, title: "Tabungan Persalinan" },
];
const PENGELUARAN_ROWS = [
  { r: 5, title: "Entertainment" },
  { r: 6, title: "Uang Saku Mas" },
  { r: 7, title: "Listrik" },
  { r: 8, title: "Air" },
  { r: 9, title: "Internet" },
  { r: 10, title: "Netflix" },
  { r: 11, title: "Spotify" },
  { r: 12, title: "Apple" },
  { r: 13, title: "Bensin" },
  { r: 14, title: "Perlengkapan Bayi" },
  { r: 15, title: "Catering" },
];

// ---------- Todo definitions (dynamic: any named row) ----------
function todoTitles(ws) {
  const range = XLSX.utils.decode_range(ws["!ref"]);
  const titles = [];
  for (let r = 2; r <= range.e.r; r++) {
    const value = cellValue(ws, r, 1); // col B = task name
    if (typeof value === "string" && !value.includes("Tambahkan")) {
      titles.push({ r, title: value.trim() });
    }
  }
  return titles;
}

console.log(`Bulan ditemukan: ${[...allMonths].sort().length}`);
console.log([...allMonths].sort().join(", "));

// ---------- Reset existing data ----------
await prisma.todoTemplate.deleteMany();
await prisma.internalLoan.deleteMany();
await prisma.monthlyTodo.deleteMany();
await prisma.budgetAllocation.deleteMany();
await prisma.incomeItem.deleteMany();
await prisma.monthlyPeriod.deleteMany();

let periodCount = 0;
let skippedLoans = 0;

for (const monthYear of [...allMonths].sort()) {
  const incomes = [];
  const pemasukanCol = Object.keys(pemasukanMonths).find(
    (c) => pemasukanMonths[c] === monthYear,
  );
  const tabunganCol = Object.keys(tabunganMonths).find(
    (c) => tabunganMonths[c] === monthYear,
  );
  const pengeluaranCol = Object.keys(pengeluaranMonths).find(
    (c) => pengeluaranMonths[c] === monthYear,
  );
  const todoCol = Object.keys(todoMonths).find(
    (c) => todoMonths[c] === monthYear,
  );

  const hasData = [pemasukanCol, tabunganCol, pengeluaranCol, todoCol].some(
    (c) => c !== undefined,
  );
  if (!hasData) continue;

  if (pemasukanCol !== undefined) {
    const c = Number(pemasukanCol);
    for (const { r, title } of INCOME_ROWS) {
      const amount = cellValue(pemasukan, r, c);
      if (typeof amount === "number") incomes.push({ title, amount, type: "INCOME" });
    }
    for (const { r, title } of DEDUCTION_ROWS) {
      const amount = cellValue(pemasukan, r, c);
      if (typeof amount === "number") {
        incomes.push({ title, amount, type: "DEDUCTION" });
      }
    }
  }

  const netIncome =
    pemasukanCol !== undefined
      ? (cellValue(pemasukan, 20, Number(pemasukanCol)) ?? undefined)
      : undefined;
  const totalNetIncome =
    typeof netIncome === "number"
      ? netIncome
      : incomes.reduce((sum, item) => sum + (item.type === "INCOME" ? item.amount : -item.amount), 0);

  const allocations = [];

  if (tabunganCol !== undefined) {
    const c = Number(tabunganCol);
    for (const { r, title } of TABUNGAN_ROWS) {
      const amount = cellValue(tabungan, r, c);
      if (typeof amount !== "number") continue;
      allocations.push({
        title,
        group: "TABUNGAN",
        allocationType: "PERCENTAGE",
        percentageValue: totalNetIncome > 0 ? round4((amount / totalNetIncome) * 100) : 0,
        allocatedAmount: amount,
      });
    }
  }

  if (pengeluaranCol !== undefined) {
    const c = Number(pengeluaranCol);
    // Basis chain: pengeluaran percentage derives from Basis C
    // (net income after ALL savings), so historical amounts stay
    // reproducible when copied forward to new months.
    const tabunganTotal = allocations
      .filter((a) => a.group === "TABUNGAN")
      .reduce((sum, a) => sum + a.allocatedAmount, 0);
    const basisC = totalNetIncome - tabunganTotal;
    for (const { r, title } of PENGELUARAN_ROWS) {
      const amount = cellValue(pengeluaran, r, c);
      if (typeof amount !== "number") continue;
      const isPercentage = hasFormula(pengeluaran, r, c);
      allocations.push({
        title,
        group: "PENGELUARAN",
        allocationType: isPercentage ? "PERCENTAGE" : "FIXED",
        percentageValue:
          isPercentage && basisC > 0 ? round4((amount / basisC) * 100) : isPercentage ? 0 : null,
        allocatedAmount: amount,
      });
    }
  }

  const todos = [];
  if (todoCol !== undefined) {
    const c = Number(todoCol);
    for (const { r, title } of todoTitles(todoSheet)) {
      const done = cellValue(todoSheet, r, c);
      todos.push({ taskName: title, isDone: done === true });
    }
  }

  await prisma.monthlyPeriod.create({
    data: {
      monthYear,
      totalNetIncome: Math.round((totalNetIncome + Number.EPSILON) * 100) / 100,
      incomes: { create: incomes },
      allocations: { create: allocations },
      todos: { create: todos },
    },
  });
  periodCount++;
}
console.log(`Periode dibuat: ${periodCount}`);

// ---------- Kasbon (internal loans) — standalone, not tied to any period ----------
const kasbonRange = XLSX.utils.decode_range(kasbon["!ref"]);
let loanCount = 0;
for (let r = 4; r <= kasbonRange.e.r; r++) {
  const dateSerial = cellValue(kasbon, r, 1); // col B = tanggal
  const itemName = cellValue(kasbon, r, 2); // col C = item
  const source = cellValue(kasbon, r, 3); // col D = tabungan sumber
  const totalAmount = cellValue(kasbon, r, 4); // col E = kasbon
  if (typeof itemName !== "string" || itemName.includes("Tambahkan")) continue;
  if (typeof totalAmount !== "number") continue;

  const createdAt = new Date(
    Date.UTC(1970, 0, 1) + Math.round((dateSerial - 25569) * 86400000),
  );
  const sourceName = typeof source === "string" ? source.trim() : "";
  const termMonths = Math.max(0, Math.floor(cellValue(kasbon, r, 5) ?? 0)); // col F
  const paidMonths = Math.max(0, Math.floor(cellValue(kasbon, r, 6) ?? 0)); // col G
  const monthlyInstallment = cellValue(kasbon, r, 7) ?? 0; // col H
  const sisa = cellValue(kasbon, r, 10); // col K = sisa kasbon
  const statusText =
    typeof cellValue(kasbon, r, 11) === "string" ? cellValue(kasbon, r, 11).toLowerCase() : ""; // col L

  const status =
    (typeof sisa === "number" && sisa <= 0) || statusText.includes("lunas")
      ? "LUNAS"
      : "BELUM_LUNAS";

  if (!sourceName) {
    skippedLoans++;
    console.warn(`  skip kasbon "${itemName}": sumber kosong`);
    continue;
  }

  await prisma.internalLoan.create({
    data: {
      sourceName,
      itemName: itemName.trim(),
      totalAmount,
      termMonths,
      paidMonths,
      monthlyInstallment,
      status,
      createdAt,
    },
  });
  loanCount++;
}
console.log(`Kasbon dibuat: ${loanCount}, dilewati: ${skippedLoans}`);

// ---------- Seed To-Do Awal Bulan templates from the Excel master list ----------
const templateNames = todoTitles(todoSheet).map((t) => t.title);
for (const taskName of templateNames) {
  await prisma.todoTemplate.create({ data: { taskName } });
}
console.log(`Template To-Do dibuat: ${templateNames.length}`);

await prisma.$disconnect();
