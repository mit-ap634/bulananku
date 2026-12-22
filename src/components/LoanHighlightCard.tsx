"use client";

import { HandCoins, ArrowRight, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatIDR } from "@/lib/calculation";
import { useLanguage } from "@/lib/i18n";
import type { InternalLoan } from "@/lib/types";

type Props = {
  loans: InternalLoan[];
  onNavigate: () => void;
};

export function LoanHighlightCard({ loans, onNavigate }: Props) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const activeLoans = loans.filter((l) => l.status !== "LUNAS");

  const totalEver = loans.reduce((s, l) => s + l.totalAmount, 0);
  const totalPaid = loans.reduce((s, l) => {
    const payments = l.payments || [];
    return (
      s +
      (payments.length > 0
        ? payments.reduce((ps, p) => ps + p.amount, 0)
        : l.paidMonths * l.monthlyInstallment)
    );
  }, 0);
  const totalRemaining = Math.max(0, totalEver - totalPaid);

  return (
    <Card className="rounded-lg border border-border bg-card">
      <CardHeader className="flex flex-col gap-1.5 p-6 pb-3">
        <div className="flex items-center justify-between gap-4 w-full">
          <div className="flex items-center gap-2">
            <HandCoins className="size-4 text-muted-foreground" />
            <CardTitle className="text-base font-bold text-foreground">
              {isEn ? "Savings Loans" : "Kasbon Tabungan"}
            </CardTitle>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onNavigate}
            className="h-7 px-2.5 text-xs text-muted-foreground hover:text-primary gap-1 rounded-lg"
          >
            {isEn ? "View Details" : "Lihat Detail"}
            <ArrowRight className="size-3" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="px-6 pb-6 space-y-4">
        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-lg bg-muted/40 border border-border px-3 py-2.5">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              {isEn ? "Total Loans" : "Total Kasbon"}
            </p>
            <p className="text-sm font-bold text-foreground tabular-nums mt-0.5">
              {formatIDR(totalEver)}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {loans.length} {isEn ? "transactions" : "transaksi"}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 border border-border px-3 py-2.5">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              {isEn ? "Paid" : "Sudah Dibayar"}
            </p>
            <p className="text-sm font-bold text-primary tabular-nums mt-0.5">
              {formatIDR(totalPaid)}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {loans.filter((l) => l.status === "LUNAS").length} {isEn ? "settled" : "lunas"}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 border border-border px-3 py-2.5">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              {isEn ? "Remaining" : "Sisa Hutang"}
            </p>
            <p className="text-sm font-bold text-foreground tabular-nums mt-0.5">
              {formatIDR(totalRemaining)}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {activeLoans.length} {isEn ? "active" : "aktif"}
            </p>
          </div>
        </div>

        {/* Active Loans Mini List */}
        {activeLoans.length > 0 ? (
          <div className="space-y-2">
            {activeLoans.slice(0, 3).map((loan) => {
              const payments = loan.payments || [];
              const paid =
                payments.length > 0
                  ? payments.reduce((s, p) => s + p.amount, 0)
                  : loan.paidMonths * loan.monthlyInstallment;
              const progress =
                loan.totalAmount > 0
                  ? Math.min(100, (paid / loan.totalAmount) * 100)
                  : 0;
              const remaining = Math.max(0, loan.totalAmount - paid);
              const paidCount = payments.length || loan.paidMonths;
              const isOverTerm = paidCount > loan.termMonths;

              return (
                <div
                  key={loan.id}
                  className="flex items-center gap-3 rounded-md bg-muted/40 px-3 py-2 border border-border"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {loan.itemName}
                      </p>
                      {isOverTerm && (
                        <AlertTriangle className="size-3 text-muted-foreground shrink-0" />
                      )}
                    </div>
                    <Progress value={progress} className="mt-1.5 h-1 bg-slate-200" />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground tabular-nums shrink-0">
                    {formatIDR(remaining)}
                  </p>
                </div>
              );
            })}
            {activeLoans.length > 3 && (
              <p className="text-center text-[11px] text-muted-foreground">
                +{activeLoans.length - 3} kasbon lainnya
              </p>
            )}
          </div>
        ) : loans.length > 0 ? (
          <p className="text-center text-xs text-muted-foreground py-2">
            Semua kasbon sudah lunas 🎉
          </p>
        ) : (
          <p className="text-center text-xs text-muted-foreground py-2">
            Belum ada kasbon tercatat
          </p>
        )}
      </CardContent>
    </Card>
  );
}
