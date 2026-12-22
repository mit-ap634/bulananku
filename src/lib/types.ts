import type {
  IncomeItemRow,
  BudgetAllocationRow,
  MonthlyPeriodRow,
  MonthlyTodoRow,
  TodoTemplateRow,
  InternalLoanRow,
  LoanPaymentHistoryRow,
} from "@/db/schema";

// ─── Re-export Row types as domain types ──────────────────────────────────────
export type { IncomeItemRow as IncomeItem };
export type { BudgetAllocationRow as BudgetAllocation };
export type { MonthlyPeriodRow as MonthlyPeriod };
export type { MonthlyTodoRow as MonthlyTodo };
export type { TodoTemplateRow as TodoTemplate };
export type { LoanPaymentHistoryRow as LoanPaymentHistory };
export type InternalLoan = InternalLoanRow & {
  payments?: LoanPaymentHistoryRow[];
};

// ─── Enum-like types ──────────────────────────────────────────────────────────
export type IncomeType = "INCOME" | "DEDUCTION";
export type AllocationType = "PERCENTAGE" | "FIXED";
export type GroupType = "TABUNGAN" | "PENGELUARAN";
export type LoanStatus = "LUNAS" | "BELUM_LUNAS";

/** GET /api/periods/[monthYear] response (kasbon is standalone, not included) */
export type PeriodSnapshot = MonthlyPeriodRow & {
  incomes: IncomeItemRow[];
  allocations: BudgetAllocationRow[];
  todos: MonthlyTodoRow[];
};

/** GET /api/periods response */
export type PeriodSummary = Pick<
  MonthlyPeriodRow,
  "id" | "monthYear" | "totalNetIncome"
>;

/** POST /api/periods payload — todos omitted = seed from active templates */
export type NewPeriodPayload = {
  monthYear: string;
  incomes: {
    id?: string;
    title: string;
    amount: number;
    type: IncomeType;
    deductionType?: AllocationType;
    percentageValue?: number | null;
    targetIncomeId?: string | null;
  }[];
  allocationSettings: {
    title: string;
    group: GroupType;
    allocationType: AllocationType;
    percentageValue: number | null;
    fixedValue: number | null;
  }[];
  todos?: { taskName: string }[];
};

/** Editable draft rows inside the new-period dialog */
export type DraftIncome = {
  id: string;
  title: string;
  type: IncomeType;
  deductionType: AllocationType;
  value: string;
  targetIncomeId?: string | null;
};
export type DraftAllocation = {
  id: string;
  title: string;
  group: GroupType;
  allocationType: AllocationType;
  value: string;
};

export type SimulationScenario = {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  incomes: DraftIncome[];
  allocations: DraftAllocation[];
};
