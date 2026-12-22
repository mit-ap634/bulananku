import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db";
import { internalLoan } from "@/db/schema";
import { deriveLoanStatus } from "@/lib/calculation";

export const dynamic = "force-dynamic";

/** List all kasbon with payment history. */
export async function GET() {
  const db = getDb();
  const loans = await db.query.internalLoan.findMany({
    orderBy: [asc(internalLoan.status), desc(internalLoan.createdAt)],
    with: {
      payments: {
        orderBy: (p, { desc: pDesc }) => [pDesc(p.installmentNumber)],
      },
    },
  });

  return NextResponse.json(loans);
}

/**
 * POST /api/loans — add a standalone internal loan (kasbon).
 * sourceName is a free label of the savings bucket (e.g., "Tabungan Rumah").
 */
export async function POST(request: Request) {
  let body: {
    sourceName?: string;
    itemName?: string;
    totalAmount?: number;
    termMonths?: number;
    monthlyInstallment?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const {
    sourceName,
    itemName,
    totalAmount,
    termMonths,
    monthlyInstallment,
  } = body;

  if (
    !sourceName?.trim() ||
    !itemName?.trim() ||
    typeof totalAmount !== "number" ||
    totalAmount <= 0
  ) {
    return NextResponse.json(
      { error: "Sumber, nama item, dan total pinjaman wajib diisi" },
      { status: 400 },
    );
  }

  let months = Math.max(0, Math.floor(termMonths ?? 0));
  let installment = Math.max(0, monthlyInstallment ?? 0);

  if (months > 0 && installment <= 0) {
    installment = Math.round(totalAmount / months);
  } else if (installment > 0 && months <= 0) {
    months = Math.ceil(totalAmount / installment);
  } else if (months <= 0 && installment <= 0) {
    months = 1;
    installment = totalAmount;
  }

  // SRD 3.4: derive status from paid months vs term.
  const status = deriveLoanStatus({
    termMonths: months,
    paidMonths: 0,
    totalAmount,
    monthlyInstallment: installment,
  });

  const db = getDb();
  const newId = crypto.randomUUID();

  await db.insert(internalLoan).values({
    id: newId,
    sourceName: sourceName.trim(),
    itemName: itemName.trim(),
    totalAmount,
    termMonths: months,
    paidMonths: 0,
    monthlyInstallment: installment,
    status,
  });

  const loan = await db.query.internalLoan.findFirst({
    where: (table, { eq }) => eq(table.id, newId),
  });

  return NextResponse.json(loan, { status: 201 });
}
