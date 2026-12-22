import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { incomeItem } from "@/db/schema";
import type { AllocationType } from "@/lib/types";
import { recomputePeriod } from "@/lib/recompute";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/incomes/[id] — edit one income/deduction item.
 * After the edit the whole basis chain of THIS period is recomputed
 * (other periods untouched). Body:
 * - INCOME rows:  { title?, amount? }
 * - DEDUCTION:    { title?, type?, amount?, deductionType?, percentageValue? }
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let body: {
    title?: string;
    amount?: number;
    type?: "INCOME" | "DEDUCTION";
    deductionType?: AllocationType;
    percentageValue?: number;
    targetIncomeId?: string | null;
    isDone?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body.amount === "number" && body.amount < 0) {
    return NextResponse.json(
      { error: "Nominal tidak boleh negatif" },
      { status: 400 },
    );
  }

  if (
    body.percentageValue !== undefined &&
    (body.percentageValue < 0 || body.percentageValue > 100)
  ) {
    return NextResponse.json(
      { error: "Persentase harus berada di antara 0 dan 100" },
      { status: 400 },
    );
  }

  const db = getDb();

  const item = await db.query.incomeItem.findFirst({
    where: eq(incomeItem.id, id),
  });
  if (!item) {
    return NextResponse.json(
      { error: "Item pemasukan tidak ditemukan" },
      { status: 404 },
    );
  }

  const updateData: Partial<typeof incomeItem.$inferInsert> = {};
  if (body.title !== undefined) updateData.title = body.title;
  if (body.type) updateData.type = body.type;
  if (typeof body.amount === "number") updateData.amount = body.amount;
  if (body.deductionType) updateData.deductionType = body.deductionType;
  if (body.percentageValue !== undefined) updateData.percentageValue = body.percentageValue;
  if (body.targetIncomeId !== undefined) updateData.targetIncomeId = body.targetIncomeId;
  if (body.isDone !== undefined) updateData.isDone = body.isDone;

  if (Object.keys(updateData).length > 0) {
    await db.update(incomeItem).set(updateData).where(eq(incomeItem.id, id));
  }

  await recomputePeriod(db, item.periodId);

  const updated = await db.query.incomeItem.findFirst({
    where: eq(incomeItem.id, id),
  });
  return NextResponse.json(updated);
}

/** DELETE /api/incomes/[id] — remove one item, then recompute the chain. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();

  const item = await db.query.incomeItem.findFirst({
    where: eq(incomeItem.id, id),
  });
  if (!item) {
    return NextResponse.json(
      { error: "Item pemasukan tidak ditemukan" },
      { status: 404 },
    );
  }

  await db.delete(incomeItem).where(eq(incomeItem.id, id));
  await recomputePeriod(db, item.periodId);

  return NextResponse.json({ ok: true });
}
