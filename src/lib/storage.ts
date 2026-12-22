import { computeMonthlySnapshot, deriveLoanStatus } from "@/lib/calculation";
import { DEMO_LOANS, DEMO_PERIODS, DEMO_TODO_TEMPLATES } from "@/lib/demo-data";
import type {
  AllocationType,
  GroupType,
  IncomeType,
  InternalLoan,
  NewPeriodPayload,
  PeriodSnapshot,
  PeriodSummary,
  TodoTemplate,
} from "@/lib/types";

export const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

const STORAGE_KEYS = {
  periods: "bulananku_demo_periods_v1",
  loans: "bulananku_demo_loans_v1",
  templates: "bulananku_demo_templates_v1",
};

type DemoStore = {
  periods: PeriodSnapshot[];
  loans: InternalLoan[];
  templates: TodoTemplate[];
};

function clone<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

function readDemoStore(): DemoStore {
  if (typeof window === "undefined") {
    return {
      periods: clone(DEMO_PERIODS),
      loans: clone(DEMO_LOANS),
      templates: clone(DEMO_TODO_TEMPLATES),
    };
  }

  const rawPeriods = window.localStorage.getItem(STORAGE_KEYS.periods);
  const rawLoans = window.localStorage.getItem(STORAGE_KEYS.loans);
  const rawTemplates = window.localStorage.getItem(STORAGE_KEYS.templates);

  if (!rawPeriods || !rawLoans || !rawTemplates) {
    const seeded: DemoStore = {
      periods: clone(DEMO_PERIODS),
      loans: clone(DEMO_LOANS),
      templates: clone(DEMO_TODO_TEMPLATES),
    };
    writeDemoStore(seeded);
    return seeded;
  }

  return {
    periods: JSON.parse(rawPeriods) as PeriodSnapshot[],
    loans: JSON.parse(rawLoans) as InternalLoan[],
    templates: JSON.parse(rawTemplates) as TodoTemplate[],
  };
}

function writeDemoStore(store: DemoStore) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEYS.periods, JSON.stringify(store.periods));
  window.localStorage.setItem(STORAGE_KEYS.loans, JSON.stringify(store.loans));
  window.localStorage.setItem(STORAGE_KEYS.templates, JSON.stringify(store.templates));
}

export function resetDemoStore() {
  const seeded: DemoStore = {
    periods: clone(DEMO_PERIODS),
    loans: clone(DEMO_LOANS),
    templates: clone(DEMO_TODO_TEMPLATES),
  };
  writeDemoStore(seeded);
}

function recomputeDemoPeriod(period: PeriodSnapshot): PeriodSnapshot {
  const snapshot = computeMonthlySnapshot(
    period.incomes.map((i) => ({
      id: i.id,
      title: i.title,
      type: i.type,
      amount: i.amount,
      deductionType: i.deductionType,
      percentageValue: i.percentageValue,
      targetIncomeId: i.targetIncomeId,
    })),
    period.allocations.map((a) => ({
      id: a.id,
      title: a.title,
      group: a.group,
      allocationType: a.allocationType,
      percentageValue: a.percentageValue,
      fixedValue: a.allocatedAmount,
    })),
  );

  const incomeAmountMap = new Map(snapshot.incomes.map((i) => [i.id, i.amount]));
  const allocAmountMap = new Map(
    snapshot.allocations.map((a) => [a.id, a.allocatedAmount]),
  );

  return {
    ...period,
    totalNetIncome: snapshot.basisB,
    updatedAt: new Date().toISOString(),
    incomes: period.incomes.map((i) => ({
      ...i,
      amount: incomeAmountMap.get(i.id) ?? i.amount,
    })),
    allocations: period.allocations.map((a) => ({
      ...a,
      allocatedAmount: allocAmountMap.get(a.id) ?? a.allocatedAmount,
    })),
  };
}

export const demoStorage = {
  async getPeriods(): Promise<PeriodSummary[]> {
    const store = readDemoStore();
    return [...store.periods]
      .sort((a, b) => b.monthYear.localeCompare(a.monthYear))
      .map((p) => ({
        id: p.id,
        monthYear: p.monthYear,
        totalNetIncome: p.totalNetIncome,
      }));
  },

  async getSnapshot(monthYear: string): Promise<PeriodSnapshot | null> {
    const store = readDemoStore();
    return store.periods.find((p) => p.monthYear === monthYear) ?? null;
  },

  async createPeriod(payload: NewPeriodPayload): Promise<PeriodSnapshot> {
    const store = readDemoStore();
    if (store.periods.some((p) => p.monthYear === payload.monthYear)) {
      throw new Error(`Periode ${payload.monthYear} sudah ada`);
    }

    const periodId = crypto.randomUUID();
    const idMap = new Map<string, string>();
    const normalizedIncomes = payload.incomes.map((item) => {
      const dbId = crypto.randomUUID();
      if (item.id) idMap.set(item.id, dbId);
      return { ...item, dbId };
    });

    const snapshot = computeMonthlySnapshot(
      normalizedIncomes.map((item) => {
        let targetId = item.targetIncomeId ?? null;
        if (targetId && idMap.has(targetId)) {
          targetId = idMap.get(targetId)!;
        }
        return {
          id: item.dbId,
          title: item.title,
          type: item.type,
          amount: item.amount,
          deductionType:
            item.type === "DEDUCTION" ? (item.deductionType ?? "FIXED") : "FIXED",
          percentageValue:
            item.type === "DEDUCTION" && item.deductionType === "PERCENTAGE"
              ? (item.percentageValue ?? 0)
              : null,
          targetIncomeId:
            item.type === "DEDUCTION" && item.deductionType === "PERCENTAGE"
              ? targetId
              : null,
        };
      }),
      payload.allocationSettings.map((setting) => ({
        title: setting.title,
        group: setting.group,
        allocationType: setting.allocationType,
        percentageValue:
          setting.allocationType === "PERCENTAGE"
            ? (setting.percentageValue ?? 0)
            : null,
        fixedValue:
          setting.allocationType === "FIXED" ? (setting.fixedValue ?? 0) : null,
      })),
    );

    const todosSource =
      payload.todos ??
      store.templates
        .filter((t) => t.isActive)
        .map((t) => ({ taskName: t.taskName }));

    const now = new Date().toISOString();
    const newPeriod: PeriodSnapshot = {
      id: periodId,
      monthYear: payload.monthYear,
      totalNetIncome: snapshot.basisB,
      createdAt: now,
      updatedAt: now,
      incomes: snapshot.incomes.map((i) => ({
        id: i.id || crypto.randomUUID(),
        periodId,
        title: i.title,
        amount: i.amount,
        type: i.type,
        deductionType: i.deductionType,
        percentageValue: i.percentageValue,
        targetIncomeId: i.targetIncomeId ?? null,
        isDone: false,
      })),
      allocations: snapshot.allocations.map((a) => ({
        id: crypto.randomUUID(),
        periodId,
        title: a.title,
        group: a.group,
        allocationType: a.allocationType,
        percentageValue: a.percentageValue,
        allocatedAmount: a.allocatedAmount,
        isDone: false,
      })),
      todos: todosSource.map((t) => ({
        id: crypto.randomUUID(),
        periodId,
        taskName: t.taskName,
        isDone: false,
      })),
    };

    store.periods.push(newPeriod);
    writeDemoStore(store);
    return newPeriod;
  },

  async deletePeriod(monthYear: string): Promise<void> {
    const store = readDemoStore();
    store.periods = store.periods.filter((p) => p.monthYear !== monthYear);
    writeDemoStore(store);
  },

  async addIncome(
    periodId: string,
    payload: {
      title: string;
      amount: number;
      type: IncomeType;
      deductionType?: AllocationType;
      percentageValue?: number;
      targetIncomeId?: string | null;
    },
  ): Promise<void> {
    if (payload.amount < 0) throw new Error("Nominal tidak boleh negatif");
    if (
      payload.deductionType === "PERCENTAGE" &&
      payload.percentageValue !== undefined &&
      (payload.percentageValue < 0 || payload.percentageValue > 100)
    ) {
      throw new Error("Persentase harus berada di antara 0 dan 100");
    }

    const store = readDemoStore();
    const idx = store.periods.findIndex((p) => p.id === periodId);
    if (idx === -1) throw new Error("Periode tidak ditemukan");

    const period = store.periods[idx];
    period.incomes.push({
      id: crypto.randomUUID(),
      periodId,
      title: payload.title,
      amount: payload.amount,
      type: payload.type,
      deductionType: payload.deductionType ?? "FIXED",
      percentageValue: payload.percentageValue ?? 0,
      targetIncomeId: payload.targetIncomeId ?? null,
      isDone: false,
    });
    store.periods[idx] = recomputeDemoPeriod(period);
    writeDemoStore(store);
  },

  async editIncome(
    id: string,
    payload: {
      title?: string;
      type?: IncomeType;
      amount?: number;
      deductionType?: AllocationType;
      percentageValue?: number;
      targetIncomeId?: string | null;
      isDone?: boolean;
    },
  ): Promise<void> {
    if (typeof payload.amount === "number" && payload.amount < 0) {
      throw new Error("Nominal tidak boleh negatif");
    }
    if (
      payload.percentageValue !== undefined &&
      (payload.percentageValue < 0 || payload.percentageValue > 100)
    ) {
      throw new Error("Persentase harus berada di antara 0 dan 100");
    }

    const store = readDemoStore();
    for (let i = 0; i < store.periods.length; i++) {
      const period = store.periods[i];
      const itemIdx = period.incomes.findIndex((inc) => inc.id === id);
      if (itemIdx !== -1) {
        const current = period.incomes[itemIdx];
        period.incomes[itemIdx] = {
          ...current,
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.type ? { type: payload.type } : {}),
          ...(typeof payload.amount === "number" ? { amount: payload.amount } : {}),
          ...(payload.deductionType ? { deductionType: payload.deductionType } : {}),
          ...(payload.percentageValue !== undefined
            ? { percentageValue: payload.percentageValue }
            : {}),
          ...(payload.targetIncomeId !== undefined
            ? { targetIncomeId: payload.targetIncomeId }
            : {}),
          ...(payload.isDone !== undefined ? { isDone: payload.isDone } : {}),
        };
        store.periods[i] = recomputeDemoPeriod(period);
        writeDemoStore(store);
        return;
      }
    }
  },

  async deleteIncome(id: string): Promise<void> {
    const store = readDemoStore();
    for (let i = 0; i < store.periods.length; i++) {
      const period = store.periods[i];
      if (period.incomes.some((inc) => inc.id === id)) {
        period.incomes = period.incomes.filter((inc) => inc.id !== id);
        store.periods[i] = recomputeDemoPeriod(period);
        writeDemoStore(store);
        return;
      }
    }
  },

  async addAllocation(
    periodId: string,
    payload: {
      title: string;
      group: GroupType;
      allocationType: AllocationType;
      percentageValue?: number;
      fixedValue?: number;
    },
  ): Promise<void> {
    const amount = payload.allocationType === "FIXED" ? (payload.fixedValue ?? 0) : 0;
    if (amount < 0) throw new Error("Nominal tidak boleh negatif");
    if (
      payload.allocationType === "PERCENTAGE" &&
      payload.percentageValue !== undefined &&
      (payload.percentageValue < 0 || payload.percentageValue > 100)
    ) {
      throw new Error("Persentase harus berada di antara 0 dan 100");
    }

    const store = readDemoStore();
    const idx = store.periods.findIndex((p) => p.id === periodId);
    if (idx === -1) throw new Error("Periode tidak ditemukan");

    const period = store.periods[idx];
    if (payload.allocationType === "PERCENTAGE") {
      const existingPct = period.allocations
        .filter((a) => a.group === payload.group && a.allocationType === "PERCENTAGE")
        .reduce((sum, a) => sum + (a.percentageValue ?? 0), 0);
      if (existingPct + (payload.percentageValue ?? 0) > 100) {
        throw new Error(
          `Total persentase grup ${payload.group} tidak boleh melebihi 100%`,
        );
      }
    }

    period.allocations.push({
      id: crypto.randomUUID(),
      periodId,
      title: payload.title,
      group: payload.group,
      allocationType: payload.allocationType,
      percentageValue: payload.percentageValue ?? 0,
      allocatedAmount: amount,
      isDone: false,
    });
    store.periods[idx] = recomputeDemoPeriod(period);
    writeDemoStore(store);
  },

  async editAllocation(
    id: string,
    payload: {
      title?: string;
      group?: GroupType;
      allocationType?: AllocationType;
      percentageValue?: number;
      fixedValue?: number;
      isDone?: boolean;
    },
  ): Promise<void> {
    if (typeof payload.fixedValue === "number" && payload.fixedValue < 0) {
      throw new Error("Nominal tidak boleh negatif");
    }
    if (
      payload.percentageValue !== undefined &&
      (payload.percentageValue < 0 || payload.percentageValue > 100)
    ) {
      throw new Error("Persentase harus berada di antara 0 dan 100");
    }

    const store = readDemoStore();
    for (let i = 0; i < store.periods.length; i++) {
      const period = store.periods[i];
      const allocIdx = period.allocations.findIndex((a) => a.id === id);
      if (allocIdx !== -1) {
        const current = period.allocations[allocIdx];
        const nextType = payload.allocationType ?? current.allocationType;
        const nextGroup = payload.group ?? current.group;

        if (nextType === "PERCENTAGE") {
          const nextPct = payload.percentageValue ?? current.percentageValue ?? 0;
          const otherPct = period.allocations
            .filter(
              (a) =>
                a.id !== id &&
                a.group === nextGroup &&
                a.allocationType === "PERCENTAGE",
            )
            .reduce((sum, a) => sum + (a.percentageValue ?? 0), 0);
          if (otherPct + nextPct > 100) {
            throw new Error(
              `Total persentase grup ${nextGroup} tidak boleh melebihi 100%`,
            );
          }
        }

        period.allocations[allocIdx] = {
          ...current,
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.group ? { group: payload.group } : {}),
          ...(payload.allocationType ? { allocationType: payload.allocationType } : {}),
          ...(payload.isDone !== undefined ? { isDone: payload.isDone } : {}),
          ...(nextType === "PERCENTAGE"
            ? {
                percentageValue:
                  payload.percentageValue ?? current.percentageValue ?? 0,
              }
            : {
                percentageValue: null,
                allocatedAmount: payload.fixedValue ?? current.allocatedAmount,
              }),
        };
        store.periods[i] = recomputeDemoPeriod(period);
        writeDemoStore(store);
        return;
      }
    }
  },

  async deleteAllocation(id: string): Promise<void> {
    const store = readDemoStore();
    for (let i = 0; i < store.periods.length; i++) {
      const period = store.periods[i];
      if (period.allocations.some((a) => a.id === id)) {
        period.allocations = period.allocations.filter((a) => a.id !== id);
        store.periods[i] = recomputeDemoPeriod(period);
        writeDemoStore(store);
        return;
      }
    }
  },

  async getTodoTemplates(): Promise<TodoTemplate[]> {
    return readDemoStore().templates;
  },

  async addTodoTemplate(taskName: string): Promise<TodoTemplate> {
    const store = readDemoStore();
    const created: TodoTemplate = {
      id: crypto.randomUUID(),
      taskName,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    store.templates.push(created);
    writeDemoStore(store);
    return created;
  },

  async toggleTodoTemplate(id: string, isActive: boolean): Promise<void> {
    const store = readDemoStore();
    const item = store.templates.find((t) => t.id === id);
    if (item) item.isActive = isActive;
    writeDemoStore(store);
  },

  async editTodoTemplate(id: string, taskName: string): Promise<void> {
    const store = readDemoStore();
    const item = store.templates.find((t) => t.id === id);
    if (item) item.taskName = taskName;
    writeDemoStore(store);
  },

  async deleteTodoTemplate(id: string): Promise<void> {
    const store = readDemoStore();
    store.templates = store.templates.filter((t) => t.id !== id);
    writeDemoStore(store);
  },

  async toggleTodo(id: string, isDone: boolean): Promise<void> {
    const store = readDemoStore();
    for (const period of store.periods) {
      const todo = period.todos.find((t) => t.id === id);
      if (todo) {
        todo.isDone = isDone;
        writeDemoStore(store);
        return;
      }
    }
  },

  async addTodo(periodId: string, taskName: string): Promise<void> {
    const store = readDemoStore();
    const period = store.periods.find((p) => p.id === periodId);
    if (!period) return;
    period.todos.push({
      id: crypto.randomUUID(),
      periodId,
      taskName,
      isDone: false,
    });
    writeDemoStore(store);
  },

  async deleteTodo(id: string): Promise<void> {
    const store = readDemoStore();
    for (const period of store.periods) {
      if (period.todos.some((t) => t.id === id)) {
        period.todos = period.todos.filter((t) => t.id !== id);
        writeDemoStore(store);
        return;
      }
    }
  },

  async getLoans(): Promise<InternalLoan[]> {
    return readDemoStore().loans;
  },

  async addLoan(payload: {
    sourceName: string;
    itemName: string;
    totalAmount: number;
    termMonths: number;
    monthlyInstallment: number;
  }): Promise<void> {
    const store = readDemoStore();
    const status = deriveLoanStatus({
      termMonths: payload.termMonths,
      paidMonths: 0,
      totalAmount: payload.totalAmount,
      monthlyInstallment: payload.monthlyInstallment,
    });
    store.loans.unshift({
      id: crypto.randomUUID(),
      sourceName: payload.sourceName,
      itemName: payload.itemName,
      totalAmount: payload.totalAmount,
      termMonths: payload.termMonths,
      paidMonths: 0,
      monthlyInstallment: payload.monthlyInstallment,
      status,
      createdAt: new Date().toISOString(),
      payments: [],
    });
    writeDemoStore(store);
  },

  async editLoan(
    id: string,
    payload: {
      sourceName: string;
      itemName: string;
      totalAmount: number;
      termMonths: number;
      monthlyInstallment: number;
    },
  ): Promise<void> {
    const store = readDemoStore();
    const loan = store.loans.find((l) => l.id === id);
    if (!loan) return;
    Object.assign(loan, payload);
    loan.status = deriveLoanStatus({ ...loan, payments: loan.payments });
    writeDemoStore(store);
  },

  async deleteLoan(id: string): Promise<void> {
    const store = readDemoStore();
    store.loans = store.loans.filter((l) => l.id !== id);
    writeDemoStore(store);
  },

  async payLoan(
    id: string,
    payload?: { amount?: number; note?: string; periodMonthYear?: string },
  ): Promise<void> {
    const store = readDemoStore();
    const loan = store.loans.find((l) => l.id === id);
    if (!loan || loan.status === "LUNAS") return;

    const paymentAmount =
      typeof payload?.amount === "number" && payload.amount > 0
        ? payload.amount
        : loan.monthlyInstallment;
    const nextInstallmentNumber = (loan.paidMonths || 0) + 1;

    loan.payments = loan.payments ?? [];
    loan.payments.unshift({
      id: crypto.randomUUID(),
      loanId: id,
      installmentNumber: nextInstallmentNumber,
      amount: paymentAmount,
      periodMonthYear: payload?.periodMonthYear ?? null,
      note: payload?.note?.trim() ?? null,
      paidAt: new Date().toISOString(),
    });
    loan.paidMonths = nextInstallmentNumber;
    loan.status = deriveLoanStatus({ ...loan, payments: loan.payments });

    if (payload?.periodMonthYear) {
      const pIdx = store.periods.findIndex(
        (p) => p.monthYear === payload.periodMonthYear,
      );
      if (pIdx !== -1) {
        const period = store.periods[pIdx];
        period.allocations.push({
          id: crypto.randomUUID(),
          periodId: period.id,
          title: `Cicilan Kasbon: ${loan.itemName}`,
          group: "PENGELUARAN",
          allocationType: "FIXED",
          percentageValue: null,
          allocatedAmount: paymentAmount,
          isDone: true,
        });
        store.periods[pIdx] = recomputeDemoPeriod(period);
      }
    }

    writeDemoStore(store);
  },

  async unpayLoan(id: string): Promise<void> {
    const store = readDemoStore();
    const loan = store.loans.find((l) => l.id === id);
    if (!loan) return;

    const latest = loan.payments?.[0];
    if (latest) {
      loan.payments = loan.payments?.filter((p) => p.id !== latest.id) ?? [];
      if (latest.periodMonthYear) {
        const pIdx = store.periods.findIndex(
          (p) => p.monthYear === latest.periodMonthYear,
        );
        if (pIdx !== -1) {
          const period = store.periods[pIdx];
          period.allocations = period.allocations.filter(
            (a) =>
              !(
                a.title === `Cicilan Kasbon: ${loan.itemName}` &&
                a.allocatedAmount === latest.amount
              ),
          );
          store.periods[pIdx] = recomputeDemoPeriod(period);
        }
      }
    }
    loan.paidMonths = Math.max(0, loan.paidMonths - 1);
    loan.status = deriveLoanStatus({ ...loan, payments: loan.payments });
    writeDemoStore(store);
  },

  async deleteLoanPayment(loanId: string, paymentId: string): Promise<void> {
    const store = readDemoStore();
    const loan = store.loans.find((l) => l.id === loanId);
    if (!loan) return;

    const target = loan.payments?.find((p) => p.id === paymentId);
    loan.payments = loan.payments?.filter((p) => p.id !== paymentId) ?? [];
    loan.paidMonths = loan.payments.length;
    loan.status = deriveLoanStatus({ ...loan, payments: loan.payments });

    if (target?.periodMonthYear) {
      const pIdx = store.periods.findIndex(
        (p) => p.monthYear === target.periodMonthYear,
      );
      if (pIdx !== -1) {
        const period = store.periods[pIdx];
        period.allocations = period.allocations.filter(
          (a) =>
            !(
              a.title === `Cicilan Kasbon: ${loan.itemName}` &&
              a.allocatedAmount === target.amount
            ),
        );
        store.periods[pIdx] = recomputeDemoPeriod(period);
      }
    }
    writeDemoStore(store);
  },
};
