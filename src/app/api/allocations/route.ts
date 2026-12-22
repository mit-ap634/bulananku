import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { monthlyPeriod, budgetAllocation } from "@/db/schema";
import type { GroupType, AllocationType } from "@/lib/types";
import { recomputePeriod } from "@/lib/recompute";

export const dynamic = "force-dynamic";

/**
 * POST /api/allocations — add a new allocation item (Tabungan / Pengeluaran).
 * Body: { periodId, title, amount, group, allocationType?, percentageValue? }
 */
export async function POST(request: Request) {
  let body: {
    periodId: string;
    title: string;
    amount: number;
    group: GroupType;
    allocationType?: AllocationType;
    percentageValue?: number;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.periodId || !body.title || body.amount === undefined || !body.group) {
    return NextResponse.json(
      { error: "Field periodId, title, amount, dan group wajib diisi" },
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
    body.allocationType === "PERCENTAGE" &&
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
    with: { allocations: true },
  });

  if (!period) {
    return NextResponse.json(
      { error: "Periode tidak ditemukan" },
      { status: 404 },
    );
  }

  if ((body.allocationType ?? "PERCENTAGE") === "PERCENTAGE") {
    const existingGroupPct = period.allocations
      .filter((a) => a.group === body.group && a.allocationType === "PERCENTAGE")
      .reduce((sum, a) => sum + (a.percentageValue ?? 0), 0);
    if (existingGroupPct + (body.percentageValue ?? 0) > 100) {
      return NextResponse.json(
        { error: `Total persentase grup ${body.group} tidak boleh melebihi 100%` },
        { status: 400 },
      );
    }
  }

  const newId = crypto.randomUUID();
  await db.insert(budgetAllocation).values({
    id: newId,
    periodId: body.periodId,
    title: body.title,
    group: body.group,
    allocationType: body.allocationType ?? "PERCENTAGE",
    percentageValue: body.percentageValue ?? 0,
    allocatedAmount: body.amount,
  });

  await recomputePeriod(db, period.id);

  const created = await db.query.budgetAllocation.findFirst({
    where: eq(budgetAllocation.id, newId),
  });

  return NextResponse.json(created, { status: 201 });
}
