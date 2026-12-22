import type {
  AllocationType,
  GroupType,
  IncomeType,
  LoanStatus,
} from "@/lib/types";

/**
 * Basis chain (user-defined allocation concept):
 *
 *   Basis A = Σ pemasukan
 *   Basis B = A − Σ potongan        <- potongan: nominal atau % × A
 *   Basis C = B − Σ tabungan        <- tabungan: nominal atau % × B
 *   Sisa    = C − Σ pengeluaran     <- pengeluaran: nominal atau % × C
 *              ("Uang Bulanan (Tidak Teralokasi)")
 *
 * Percentages within a group all use the full base of that group.
 */

export type IncomeSetting = {
  id?: string;
  title: string;
  type: IncomeType;
  amount: number;
  deductionType: AllocationType;
  percentageValue: number | null;
  targetIncomeId?: string | null;
};

export type AllocationSetting = {
  id?: string;
  title: string;
  group: GroupType;
  allocationType: AllocationType;
  percentageValue: number | null;
  fixedValue: number | null;
};

export type MonthlySnapshot = {
  basisA: number;
  basisB: number; // also stored as MonthlyPeriod.totalNetIncome
  basisC: number;
  unallocated: number;
  incomes: (IncomeSetting & { amount: number })[];
  allocations: (AllocationSetting & { allocatedAmount: number })[];
};

export function computeMonthlySnapshot(
  incomes: IncomeSetting[],
  allocations: AllocationSetting[],
): MonthlySnapshot {
  const basisA = round2(
    incomes
      .filter((i) => i.type === "INCOME")
      .reduce((sum, i) => sum + i.amount, 0),
  );

  const incomeItemsMap = new Map<string, number>();
  incomes.forEach((i) => {
    if (i.type === "INCOME" && i.id) {
      incomeItemsMap.set(i.id, i.amount);
    }
  });

  // Potongan: PERCENTAGE -> % × (Specific Income || Basis A); FIXED -> nominal.
  const finalIncomes = incomes.map((i) => {
    if (i.type === "DEDUCTION" && i.deductionType === "PERCENTAGE") {
      let baseAmount = basisA;
      if (i.targetIncomeId && incomeItemsMap.has(i.targetIncomeId)) {
        baseAmount = incomeItemsMap.get(i.targetIncomeId)!;
      }
      return {
        ...i,
        amount: round2((baseAmount * (i.percentageValue ?? 0)) / 100),
      };
    }
    return { ...i, amount: round2(i.amount) };
  });
  const basisB = round2(
    basisA -
      finalIncomes
        .filter((i) => i.type === "DEDUCTION")
        .reduce((sum, i) => sum + i.amount, 0),
  );

  const groupAmount = (
    a: AllocationSetting,
    base: number,
  ): AllocationSetting & { allocatedAmount: number } => ({
    ...a,
    allocatedAmount:
      a.allocationType === "PERCENTAGE"
        ? round2((base * (a.percentageValue ?? 0)) / 100)
        : round2(a.fixedValue ?? 0),
  });

  // Tabungan: % × max(0, Basis B); Pengeluaran: % × max(0, Basis C).
  const tabunganBase = Math.max(0, basisB);
  const finalTabungan = allocations
    .filter((a) => a.group === "TABUNGAN")
    .map((a) => groupAmount(a, tabunganBase));
  const basisC = round2(
    basisB - finalTabungan.reduce((sum, a) => sum + a.allocatedAmount, 0),
  );
  const pengeluaranBase = Math.max(0, basisC);
  const finalPengeluaran = allocations
    .filter((a) => a.group === "PENGELUARAN")
    .map((a) => groupAmount(a, pengeluaranBase));
  const unallocated = round2(
    basisC - finalPengeluaran.reduce((sum, a) => sum + a.allocatedAmount, 0),
  );

  return {
    basisA,
    basisB,
    basisC,
    unallocated,
    incomes: finalIncomes,
    allocations: [...finalTabungan, ...finalPengeluaran],
  };
}

/**
 * SRD 3.4: Remaining = Total Amount - Total Paid
 * Calculates exact sum from payments array if available, otherwise falls back to paidMonths * monthlyInstallment
 */
export function calculateLoanRemaining(loan: {
  totalAmount: number;
  paidMonths: number;
  monthlyInstallment: number;
  payments?: { amount: number }[];
}): number {
  let paid = 0;
  if (loan.payments && loan.payments.length > 0) {
    paid = loan.payments.reduce((sum, p) => sum + p.amount, 0);
  } else {
    paid = loan.paidMonths * loan.monthlyInstallment;
  }
  return round2(Math.max(loan.totalAmount - paid, 0));
}

/**
 * SRD 3.4: status becomes LUNAS automatically when
 * Remaining <= 0 or Paid Months >= Term Months.
 */
export function deriveLoanStatus(loan: {
  termMonths: number;
  paidMonths: number;
  totalAmount: number;
  monthlyInstallment: number;
  payments?: { amount: number }[];
}): LoanStatus {
  const remaining = calculateLoanRemaining(loan);
  if (loan.totalAmount > 0 && remaining <= 0) {
    return "LUNAS";
  }
  if (loan.termMonths > 0 && loan.paidMonths >= loan.termMonths && remaining <= 0) {
    return "LUNAS";
  }
  return "BELUM_LUNAS";
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Indonesian Rupiah formatting, e.g. Rp 12.345.678 */
export function formatIDR(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

/** "2026-08" -> "Agustus 2026" */
const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function formatMonthYear(monthYear: string): string {
  const [year, month] = monthYear.split("-").map(Number);
  return `${MONTH_NAMES[(month ?? 1) - 1]} ${year}`;
}

/** Format number or numeric string with Indonesian thousands separator (e.g. 5000000 -> "5.000.000") */
export function formatThousands(val: number | string | undefined | null): string {
  if (val === "" || val === undefined || val === null) return "";
  const clean = String(val).replace(/\D/g, "");
  if (!clean) return "";
  return new Intl.NumberFormat("id-ID").format(Number(clean));
}

/** Strip non-digit characters from string */
export function parseThousands(val: string): string {
  return val.replace(/\D/g, "");
}

