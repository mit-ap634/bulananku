import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { monthlyPeriod, incomeItem } from "@/db/schema";
import type { IncomeType, AllocationType } from "@/lib/types";
import { recomputePeriod } from "@/lib/recompute";

export const dynamic = "force-dynamic";

/**
 * POST /api/incomes — add a new income/deduction item to a period.
 * Body: { periodId, title, amount, type, deductionType?, percentageValue?, targetIncomeId? }
 */
export async function POST(request: Request) {
  let body: {
    periodId: string;
    title: string;
    amount: number;
    type: IncomeType;
    deductionType?: AllocationType;
    percentageValue?: number;
    targetIncomeId?: string | null;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.periodId || !body.title || body.amount === undefined || !body.type) {
    return NextResponse.json(
      { error: "Field periodId, title, amount, dan type wajib diisi" },
      { status: 400 },
    );
  }

  if (typeof body.amount !== "number" || body.amount < 0) {
    return NextResponse.json(
      { error: "Nominal tidak boleh negatif" },
      { status: 400 },
    );
  }

  if (
    body.deductionType === "PERCENTAGE" &&
    body.percentageValue !== undefined &&
    (body.percentageValue < 0 || body.percentageValue > 100)
  ) {
    return NextResponse.json(
      { error: "Persentase harus berada di antara 0 dan 100" },
      { status: 400 },
    );
  }

  const db = getDb();

  const period = await db.query.monthlyPeriod.findFirst({
    where: eq(monthlyPeriod.id, body.periodId),
  });

  if (!period) {
    return NextResponse.json(
      { error: "Periode tidak ditemukan" },
      { status: 404 },
    );
  }

  const newId = crypto.randomUUID();
  await db.insert(incomeItem).values({
    id: newId,
    periodId: body.periodId,
    title: body.title,
    amount: body.amount,
    type: body.type,
    deductionType: body.deductionType ?? "FIXED",
    percentageValue: body.percentageValue ?? 0,
    targetIncomeId: body.targetIncomeId ?? null,
  });

  await recomputePeriod(db, period.id);

  const created = await db.query.incomeItem.findFirst({
    where: eq(incomeItem.id, newId),
  });

  return NextResponse.json(created, { status: 201 });
}
