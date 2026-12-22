import { NextResponse } from "next/server";
import { eq, desc, and } from "drizzle-orm";
import { getDb } from "@/db";
import {
  internalLoan,
  loanPaymentHistory,
  monthlyPeriod,
  budgetAllocation,
} from "@/db/schema";
import { calculateLoanRemaining, deriveLoanStatus } from "@/lib/calculation";
import { recomputePeriod } from "@/lib/recompute";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/loans/[id]
 * - { action: "pay", amount?: number, note?: string, periodMonthYear?: string } -> record one installment & insert LoanPaymentHistory
 * - { action: "delete_payment", paymentId: string } -> delete specific payment record & decrement paidMonths
 * - { action: "unpay" } -> rollback latest payment record
 * - edit fields (sourceName, itemName, totalAmount, termMonths, monthlyInstallment) -> update info
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let body: {
    action?: string;
    paymentId?: string;
    amount?: number;
    note?: string;
    periodMonthYear?: string;
    sourceName?: string;
    itemName?: string;
    totalAmount?: number;
    termMonths?: number;
    monthlyInstallment?: number;
  } = {};
  try {
    body = await request.json();
  } catch {
    body = { action: "pay" };
  }

  const db = getDb();
  const loan = await db.query.internalLoan.findFirst({
    where: eq(internalLoan.id, id),
    with: {
      payments: {
        orderBy: [desc(loanPaymentHistory.installmentNumber)],
      },
    },
  });
  if (!loan) {
    return NextResponse.json({ error: "Kasbon tidak ditemukan" }, { status: 404 });
  }

  // ── Action: Pay ─────────────────────────────────────────────────────────────
  if (body.action === "pay") {
    if (loan.status === "LUNAS") {
      return NextResponse.json({
        ...loan,
        remaining: calculateLoanRemaining(loan),
      });
    }

    if (body.amount !== undefined && (typeof body.amount !== "number" || body.amount <= 0)) {
      return NextResponse.json(
        { error: "Nominal pembayaran harus lebih dari 0" },
        { status: 400 },
      );
    }

    const nextInstallmentNumber = (loan.paidMonths || 0) + 1;
    const paymentAmount = typeof body.amount === "number" && body.amount > 0 ? body.amount : loan.monthlyInstallment;
    const paidMonths = nextInstallmentNumber;

    const simulatedPayments = [
      ...(loan.payments || []),
      { amount: paymentAmount } as any,
    ];
    const newStatus = deriveLoanStatus({ ...loan, paidMonths, payments: simulatedPayments });

    const batchOps: any[] = [
      db.insert(loanPaymentHistory).values({
        id: crypto.randomUUID(),
        loanId: id,
        installmentNumber: nextInstallmentNumber,
        amount: paymentAmount,
        periodMonthYear: body.periodMonthYear || null,
        note: body.note?.trim() || null,
      }),
      db
        .update(internalLoan)
        .set({
          paidMonths,
          status: newStatus,
        })
        .where(eq(internalLoan.id, id)),
    ];

    let targetPeriodId: string | null = null;
    if (body.periodMonthYear) {
      const targetPeriod = await db.query.monthlyPeriod.findFirst({
        where: eq(monthlyPeriod.monthYear, body.periodMonthYear),
      });
      if (targetPeriod) {
        targetPeriodId = targetPeriod.id;
        batchOps.push(
          db.insert(budgetAllocation).values({
            id: crypto.randomUUID(),
            periodId: targetPeriod.id,
            title: `Cicilan Kasbon: ${loan.itemName}`,
            group: "PENGELUARAN",
            allocationType: "FIXED",
            percentageValue: null,
            allocatedAmount: paymentAmount,
            isDone: true,
          }),
        );
      }
    }

    await db.batch(batchOps as any);

    if (targetPeriodId) {
      await recomputePeriod(db, targetPeriodId);
    }

    const updated = await db.query.internalLoan.findFirst({
      where: eq(internalLoan.id, id),
      with: {
        payments: {
          orderBy: [desc(loanPaymentHistory.installmentNumber)],
        },
      },
    });
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json({
      ...updated,
      remaining: calculateLoanRemaining(updated),
    });
  }

  // ── Action: Delete Specific Payment ─────────────────────────────────────────
  if (body.action === "delete_payment" && body.paymentId) {
    const paymentToDelete = await db.query.loanPaymentHistory.findFirst({
      where: and(
        eq(loanPaymentHistory.id, body.paymentId),
        eq(loanPaymentHistory.loanId, id),
      ),
    });

    if (!paymentToDelete) {
      return NextResponse.json({ error: "Data pembayaran tidak ditemukan" }, { status: 404 });
    }

    await db.delete(loanPaymentHistory).where(eq(loanPaymentHistory.id, body.paymentId));

    // Get remaining payments to re-calculate count
    const remainingPayments = await db.query.loanPaymentHistory.findMany({
      where: eq(loanPaymentHistory.loanId, id),
      orderBy: [desc(loanPaymentHistory.installmentNumber)],
    });

    const paidMonths = remainingPayments.length;
    const newStatus = deriveLoanStatus({ ...loan, paidMonths, payments: remainingPayments });

    await db
      .update(internalLoan)
      .set({
        paidMonths,
        status: newStatus,
      })
      .where(eq(internalLoan.id, id));

    if (paymentToDelete.periodMonthYear) {
      const targetPeriod = await db.query.monthlyPeriod.findFirst({
        where: eq(monthlyPeriod.monthYear, paymentToDelete.periodMonthYear),
      });
      if (targetPeriod) {
        await db.delete(budgetAllocation).where(
          and(
            eq(budgetAllocation.periodId, targetPeriod.id),
            eq(budgetAllocation.title, `Cicilan Kasbon: ${loan.itemName}`),
            eq(budgetAllocation.allocatedAmount, paymentToDelete.amount),
          ),
        );
        await recomputePeriod(db, targetPeriod.id);
      }
    }

    const updated = await db.query.internalLoan.findFirst({
      where: eq(internalLoan.id, id),
      with: {
        payments: {
          orderBy: [desc(loanPaymentHistory.installmentNumber)],
        },
      },
    });
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json({
      ...updated,
      remaining: calculateLoanRemaining(updated),
    });
  }

  // ── Action: Unpay (Undo Latest) ─────────────────────────────────────────────
  if (body.action === "unpay") {
    const latestPayment = loan.payments?.[0];
    const batchOps: any[] = [];

    if (latestPayment) {
      batchOps.push(db.delete(loanPaymentHistory).where(eq(loanPaymentHistory.id, latestPayment.id)));
    }

    const remainingPayments = (loan.payments || []).filter((p) => p.id !== latestPayment?.id);
    const paidMonths = Math.max(0, loan.paidMonths - 1);
    const newStatus = deriveLoanStatus({ ...loan, paidMonths, payments: remainingPayments });

    batchOps.push(
      db
        .update(internalLoan)
        .set({
          paidMonths,
          status: newStatus,
        })
        .where(eq(internalLoan.id, id)),
    );

    let targetPeriodId: string | null = null;
    if (latestPayment?.periodMonthYear) {
      const targetPeriod = await db.query.monthlyPeriod.findFirst({
        where: eq(monthlyPeriod.monthYear, latestPayment.periodMonthYear),
      });
      if (targetPeriod) {
        targetPeriodId = targetPeriod.id;
        batchOps.push(
          db.delete(budgetAllocation).where(
            and(
              eq(budgetAllocation.periodId, targetPeriod.id),
              eq(budgetAllocation.title, `Cicilan Kasbon: ${loan.itemName}`),
              eq(budgetAllocation.allocatedAmount, latestPayment.amount),
            ),
          ),
        );
      }
    }

    await db.batch(batchOps as any);

    if (targetPeriodId) {
      await recomputePeriod(db, targetPeriodId);
    }

    const updated = await db.query.internalLoan.findFirst({
      where: eq(internalLoan.id, id),
      with: {
        payments: {
          orderBy: [desc(loanPaymentHistory.installmentNumber)],
        },
      },
    });
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json({
      ...updated,
      remaining: calculateLoanRemaining(updated),
    });
  }

  // ── Action: Edit Loan Details ───────────────────────────────────────────────
  if (body.itemName !== undefined && !body.itemName.trim()) {
    return NextResponse.json(
      { error: "Nama item wajib diisi" },
      { status: 400 },
    );
  }

  const next = {
    sourceName: body.sourceName?.trim() || loan.sourceName,
    itemName: body.itemName?.trim() || loan.itemName,
    totalAmount: typeof body.totalAmount === "number" ? body.totalAmount : loan.totalAmount,
    termMonths:
      typeof body.termMonths === "number"
        ? Math.max(0, Math.floor(body.termMonths))
        : loan.termMonths,
    paidMonths: loan.paidMonths,
    monthlyInstallment:
      typeof body.monthlyInstallment === "number"
        ? Math.max(0, body.monthlyInstallment)
        : loan.monthlyInstallment,
  };

  const newStatus = deriveLoanStatus({ ...next, payments: loan.payments });

  await db
    .update(internalLoan)
    .set({
      sourceName: next.sourceName,
      itemName: next.itemName,
      totalAmount: next.totalAmount,
      termMonths: next.termMonths,
      monthlyInstallment: next.monthlyInstallment,
      status: newStatus,
    })
    .where(eq(internalLoan.id, id));

  const updated = await db.query.internalLoan.findFirst({
    where: eq(internalLoan.id, id),
    with: {
      payments: {
        orderBy: [desc(loanPaymentHistory.installmentNumber)],
      },
    },
  });
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    ...updated,
    remaining: calculateLoanRemaining(updated),
  });
}

/** DELETE /api/loans/[id] — remove one kasbon record. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();

  const loan = await db.query.internalLoan.findFirst({
    where: eq(internalLoan.id, id),
  });
  if (!loan) {
    return NextResponse.json({ error: "Kasbon tidak ditemukan" }, { status: 404 });
  }

  await db.delete(internalLoan).where(eq(internalLoan.id, id));

  return NextResponse.json({ ok: true });
}
