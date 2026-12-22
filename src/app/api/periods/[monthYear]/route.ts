import { NextResponse } from "next/server";
import { eq, desc, asc } from "drizzle-orm";
import { getDb } from "@/db";
import { monthlyPeriod, incomeItem, budgetAllocation, monthlyTodo } from "@/db/schema";

export const dynamic = "force-dynamic";

/**
 * SRD 5.2: GET /api/periods/[monthYear]
 * Full financial snapshot: net income, snapshotted allocations
 * (with loans), income items, and todo checklist.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ monthYear: string }> },
) {
  const { monthYear } = await params;
  const db = getDb();

  const period = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.monthYear, monthYear),
    with: {
      // INCOME rows first (I > D alphabetically, so desc puts them on top)
      incomes: { orderBy: [desc(incomeItem.type)] },
      allocations: {
        orderBy: [asc(budgetAllocation.group), asc(budgetAllocation.title)],
      },
      todos: { orderBy: [asc(monthlyTodo.taskName)] },
    },
  });

  if (!period) {
    return NextResponse.json(
      { error: `Periode ${monthYear} tidak ditemukan` },
      { status: 404 },
    );
  }

  return NextResponse.json(period);
}

/**
 * PUT /api/periods/[monthYear] — batch update incomes or allocations for a period atomically.
 * Body: { incomes?: IncomeItemInput[], allocations?: AllocationItemInput[] }
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ monthYear: string }> },
) {
  const { monthYear } = await params;
  let body: {
    incomes?: {
      id?: string;
      title: string;
      amount: number;
      type: "INCOME" | "DEDUCTION";
      deductionType?: "PERCENTAGE" | "FIXED";
      percentageValue?: number | null;
      targetIncomeId?: string | null;
    }[];
    allocations?: {
      id?: string;
      title: string;
      group: "TABUNGAN" | "PENGELUARAN";
      allocationType: "PERCENTAGE" | "FIXED";
      percentageValue?: number | null;
      allocatedAmount: number;
    }[];
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = getDb();
  const period = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.monthYear, monthYear),
    with: { incomes: true, allocations: true },
  });

  if (!period) {
    return NextResponse.json(
      { error: `Periode ${monthYear} tidak ditemukan` },
      { status: 404 },
    );
  }

  const batchOperations = [];

  // Update Incomes if provided
  if (body.incomes !== undefined) {
    // Delete existing incomes for this period
    batchOperations.push(
      db.delete(incomeItem).where(eq(incomeItem.periodId, period.id)),
    );

    const idMap = new Map<string, string>();
    const normalizedIncomes = body.incomes
      .filter((item) => item.title.trim())
      .map((item) => {
        const dbId = item.id || crypto.randomUUID();
        if (item.id) {
          idMap.set(item.id, dbId);
        }
        return { ...item, dbId };
      });

    // Insert new/draft incomes
    for (const item of normalizedIncomes) {
      let targetId = item.targetIncomeId ?? null;
      if (targetId && idMap.has(targetId)) {
        targetId = idMap.get(targetId)!;
      }
      batchOperations.push(
        db.insert(incomeItem).values({
          id: item.dbId,
          periodId: period.id,
          title: item.title.trim(),
          amount: item.amount,
          type: item.type,
          deductionType: item.deductionType ?? "FIXED",
          percentageValue: item.percentageValue ?? null,
          targetIncomeId: targetId,
          isDone: (item as any).isDone ?? false,
        }) as any,
      );
    }
  }

  // Update Allocations if provided
  if (body.allocations !== undefined) {
    // Delete existing allocations for this period
    batchOperations.push(
      db.delete(budgetAllocation).where(eq(budgetAllocation.periodId, period.id)),
    );
    // Insert new/draft allocations
    for (const item of body.allocations) {
      if (!item.title.trim()) continue;
      batchOperations.push(
        db.insert(budgetAllocation).values({
          id: item.id || crypto.randomUUID(),
          periodId: period.id,
          title: item.title.trim(),
          group: item.group,
          allocationType: item.allocationType,
          percentageValue: item.percentageValue ?? null,
          allocatedAmount: item.allocatedAmount,
          isDone: (item as any).isDone ?? false,
        }) as any,
      );
    }
  }

  if (batchOperations.length > 0) {
    await db.batch(batchOperations as any);
  }

  // Import recompute dynamically or via standard lib to recompute basis chain
  const { recomputePeriod } = await import("@/lib/recompute");
  await recomputePeriod(db, period.id);

  const updatedPeriod = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.id, period.id),
    with: {
      incomes: { orderBy: [desc(incomeItem.type)] },
      allocations: {
        orderBy: [asc(budgetAllocation.group), asc(budgetAllocation.title)],
      },
      todos: { orderBy: [asc(monthlyTodo.taskName)] },
    },
  });

  return NextResponse.json(updatedPeriod);
}

/**
 * DELETE /api/periods/[monthYear] — remove the whole month snapshot.
 * Kasbon are standalone and are NOT affected by deleting a period.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ monthYear: string }> },
) {
  const { monthYear } = await params;
  const db = getDb();

  const period = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.monthYear, monthYear),
  });
  if (!period) {
    return NextResponse.json(
      { error: `Periode ${monthYear} tidak ditemukan` },
      { status: 404 },
    );
  }

  await db.delete(monthlyPeriod).where(eq(monthlyPeriod.monthYear, monthYear));

  return NextResponse.json({ ok: true });
}
