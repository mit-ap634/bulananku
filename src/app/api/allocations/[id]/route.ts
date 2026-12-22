import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { budgetAllocation } from "@/db/schema";
import type { AllocationType, GroupType } from "@/lib/types";
import { recomputePeriod } from "@/lib/recompute";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/allocations/[id] — edit one snapshotted allocation.
 * Stored semantics: PERCENTAGE rows keep percentageValue (amount derived
 * from their group base); FIXED rows keep allocatedAmount as the nominal.
 * After the edit the whole basis chain of THIS period is recomputed.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let body: {
    title?: string;
    group?: GroupType;
    allocationType?: AllocationType;
    percentageValue?: number;
    fixedValue?: number;
    isDone?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body.fixedValue === "number" && body.fixedValue < 0) {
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

  const allocation = await db.query.budgetAllocation.findFirst({
    where: eq(budgetAllocation.id, id),
  });
  if (!allocation) {
    return NextResponse.json(
      { error: "Alokasi tidak ditemukan" },
      { status: 404 },
    );
  }

  const nextType = body.allocationType ?? allocation.allocationType;
  const nextGroup = body.group ?? allocation.group;

  if (nextType === "PERCENTAGE") {
    const nextPct = body.percentageValue ?? allocation.percentageValue ?? 0;
    const siblingAllocations = await db.query.budgetAllocation.findMany({
      where: eq(budgetAllocation.periodId, allocation.periodId),
    });
    const otherGroupPct = siblingAllocations
      .filter((a) => a.id !== id && a.group === nextGroup && a.allocationType === "PERCENTAGE")
      .reduce((sum, a) => sum + (a.percentageValue ?? 0), 0);
    if (otherGroupPct + nextPct > 100) {
      return NextResponse.json(
        { error: `Total persentase grup ${nextGroup} tidak boleh melebihi 100%` },
        { status: 400 },
      );
    }
  }

  const updateData: Partial<typeof budgetAllocation.$inferInsert> = {};

  if (body.title !== undefined) updateData.title = body.title;
  if (body.group) updateData.group = body.group;
  if (body.allocationType) updateData.allocationType = body.allocationType;
  if (body.isDone !== undefined) updateData.isDone = body.isDone;

  if (nextType === "PERCENTAGE") {
    if (body.percentageValue !== undefined || body.allocationType) {
      updateData.percentageValue = body.percentageValue ?? allocation.percentageValue ?? 0;
    }
  } else {
    if (body.fixedValue !== undefined || body.allocationType) {
      updateData.percentageValue = null;
      updateData.allocatedAmount = body.fixedValue ?? allocation.allocatedAmount;
    }
  }

  if (Object.keys(updateData).length > 0) {
    await db.update(budgetAllocation).set(updateData).where(eq(budgetAllocation.id, id));
  }

  await recomputePeriod(db, allocation.periodId);

  const updated = await db.query.budgetAllocation.findFirst({
    where: eq(budgetAllocation.id, id),
  });
  return NextResponse.json(updated);
}

/** DELETE /api/allocations/[id] — remove one allocation, then recompute. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();

  const allocation = await db.query.budgetAllocation.findFirst({
    where: eq(budgetAllocation.id, id),
  });
  if (!allocation) {
    return NextResponse.json(
      { error: "Alokasi tidak ditemukan" },
      { status: 404 },
    );
  }

  await db.delete(budgetAllocation).where(eq(budgetAllocation.id, id));
  await recomputePeriod(db, allocation.periodId);

  return NextResponse.json({ ok: true });
}
