import { NextResponse } from "next/server";
import { eq, desc, asc } from "drizzle-orm";
import { getDb } from "@/db";
import { monthlyPeriod, incomeItem, budgetAllocation, monthlyTodo, todoTemplate } from "@/db/schema";
import type { AllocationType, GroupType, IncomeType } from "@/lib/types";
import { computeMonthlySnapshot } from "@/lib/calculation";

export const dynamic = "force-dynamic";

const MONTH_YEAR_RE = /^\d{4}-\d{2}$/;

type IncomeInput = {
  id?: string;
  title: string;
  amount: number;
  type: IncomeType;
  deductionType?: AllocationType;
  percentageValue?: number | null;
  targetIncomeId?: string | null;
};
type AllocationSettingInput = {
  title: string;
  group: GroupType;
  allocationType: AllocationType;
  percentageValue?: number | null;
  fixedValue?: number;
};
type TodoInput = { taskName: string };

/**
 * POST /api/periods — initialize a new month using the basis chain:
 * A = Σ pemasukan; B = A − potongan; C = B − tabungan;
 * sisa = C − pengeluaran (uang bulanan tidak teralokasi).
 * All amounts are snapshotted for this period (SRD 3.1).
 */
export async function POST(request: Request) {
  let body: {
    monthYear?: string;
    incomes?: IncomeInput[];
    allocationSettings?: AllocationSettingInput[];
    todos?: TodoInput[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { monthYear, incomes = [], allocationSettings = [] } = body;

  if (!monthYear || !MONTH_YEAR_RE.test(monthYear)) {
    return NextResponse.json(
      { error: 'monthYear must be in "YYYY-MM" format' },
      { status: 400 },
    );
  }

  const db = getDb();

  const existing = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.monthYear, monthYear),
  });
  if (existing) {
    return NextResponse.json(
      { error: `Periode ${monthYear} sudah ada` },
      { status: 409 },
    );
  }

  // When no explicit todo list is sent, seed from the active templates
  // ("To-Do Awal Bulan" master list).
  let todos = body.todos;
  if (todos === undefined) {
    const templates = await db.query.todoTemplate.findMany({
      where: eq(todoTemplate.isActive, true),
      orderBy: [asc(todoTemplate.createdAt)],
    });
    todos = templates.map((t) => ({ taskName: t.taskName }));
  }

  // Pre-generate a DB UUID for each income item so we can map client draft IDs
  // to DB UUIDs, preserving specific targetIncomeId relationships.
  const idMap = new Map<string, string>();
  const normalizedIncomes = incomes.map((item) => {
    const dbId = crypto.randomUUID();
    if (item.id) {
      idMap.set(item.id, dbId);
    }
    return {
      ...item,
      dbId,
    };
  });

  const snapshot = computeMonthlySnapshot(
    normalizedIncomes.map((item) => {
      let targetId = item.targetIncomeId;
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
    allocationSettings.map((setting) => ({
      title: setting.title,
      group: setting.group,
      allocationType: setting.allocationType,
      percentageValue:
        setting.allocationType === "PERCENTAGE"
          ? (setting.percentageValue ?? 0)
          : null,
      fixedValue: setting.allocationType === "FIXED" ? (setting.fixedValue ?? 0) : null,
    })),
  );

  const periodId = crypto.randomUUID();

  const batchOperations = [
    db.insert(monthlyPeriod).values({
      id: periodId,
      monthYear,
      totalNetIncome: snapshot.basisB,
    }),
  ];

  for (const item of snapshot.incomes) {
    batchOperations.push(
      db.insert(incomeItem).values({
        id: item.id || crypto.randomUUID(),
        periodId,
        title: item.title,
        amount: item.amount,
        type: item.type,
        deductionType: item.deductionType,
        percentageValue: item.percentageValue,
        targetIncomeId: item.targetIncomeId,
      }) as any,
    );
  }

  for (const item of snapshot.allocations) {
    batchOperations.push(
      db.insert(budgetAllocation).values({
        id: crypto.randomUUID(),
        periodId,
        title: item.title,
        group: item.group,
        allocationType: item.allocationType,
        percentageValue: item.percentageValue,
        allocatedAmount: item.allocatedAmount,
      }) as any,
    );
  }

  for (const todo of todos) {
    batchOperations.push(
      db.insert(monthlyTodo).values({
        id: crypto.randomUUID(),
        periodId,
        taskName: todo.taskName,
      }) as any,
    );
  }

  await db.batch(batchOperations as any);

  const period = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.id, periodId),
    with: { incomes: true, allocations: true, todos: true },
  });

  return NextResponse.json(period, { status: 201 });
}

/** List all periods (for the month selector). */
export async function GET() {
  const db = getDb();
  const periods = await db
    .select({
      id: monthlyPeriod.id,
      monthYear: monthlyPeriod.monthYear,
      totalNetIncome: monthlyPeriod.totalNetIncome,
    })
    .from(monthlyPeriod)
    .orderBy(desc(monthlyPeriod.monthYear));

  return NextResponse.json(periods);
}
