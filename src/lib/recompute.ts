import { eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import { incomeItem, budgetAllocation, monthlyPeriod } from "@/db/schema";
import { computeMonthlySnapshot } from "@/lib/calculation";

/**
 * Recompute the whole basis chain for ONE period after any edit inside it
 * (income/deduction/allocation changed). PERCENTAGE items are re-derived
 * from their stored percentage; FIXED items keep their stored amount.
 * Other periods are never touched.
 *
 * Uses db.batch() for true D1 atomicity (unlike Prisma $transaction which
 * was silently ignored by the D1 adapter).
 */
export async function recomputePeriod(db: AppDb, periodId: string) {
  const period = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.id, periodId),
    with: { incomes: true, allocations: true },
  });
  if (!period) return;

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

  // db.batch() is truly atomic on Cloudflare D1 — unlike Prisma $transaction
  await db.batch([
    db.update(monthlyPeriod)
      .set({
        totalNetIncome: snapshot.basisB,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(monthlyPeriod.id, periodId)),
    ...snapshot.incomes.map((i) =>
      db.update(incomeItem)
        .set({ amount: i.amount })
        .where(eq(incomeItem.id, i.id as string))
    ),
    ...snapshot.allocations.map((a) =>
      db.update(budgetAllocation)
        .set({ allocatedAmount: a.allocatedAmount })
        .where(eq(budgetAllocation.id, a.id as string))
    ),
  ]);
}
