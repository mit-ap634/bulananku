"use client";

import { useEffect, useState } from "react";
import {
  Calculator,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Compass,
  HandCoins,
  LayoutDashboard,
  PiggyBank,
  Settings,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";

type TourStep = {
  id: string;
  target?: string;
  icon: React.ComponentType<{ className?: string }>;
  titleId: string;
  titleEn: string;
  badgeId: string;
  badgeEn: string;
  descId: string;
  descEn: string;
};

const TOUR_STEPS: TourStep[] = [
  {
    id: "flow",
    target: "summary-cards",
    icon: Compass,
    badgeId: "Alur Utama",
    badgeEn: "Core Flow",
    titleId: "1. Alur Keuangan Rumah Tangga (Basis A → B → C → Sisa)",
    titleEn: "1. Household Cashflow (Basis A → B → C → Remaining)",
    descId:
      "Bulananku memakai metode berjenjang: Pemasukan Bruto (Basis A) dikurangi Potongan Tetap/Persentase menjadi Pemasukan Bersih (Basis B). Dari Basis B disisihkan Tabungan menjadi Basis C, lalu dikurangi Pengeluaran Rutin sehingga menghasilkan Sisa Uang Bulanan.",
    descEn:
      "Bulananku uses a cascading budget flow: Gross Income (Basis A) minus Deductions equals Net Income (Basis B). Savings are deducted from Basis B to get Basis C, then Routine Expenses are subtracted to show your Unallocated Remaining cash.",
  },
  {
    id: "period",
    target: "month-selector",
    icon: LayoutDashboard,
    badgeId: "Ringkasan Bulanan",
    badgeEn: "Monthly Summary",
    titleId: "2. Pemilih Periode & Kartu Ringkasan",
    titleEn: "2. Period Selector & Summary Cards",
    descId:
      "Gunakan pemilih bulan di kanan atas untuk berpindah antar periode, membuat bulan baru (+), atau menghapus periode. Kartu ringkasan di atas menampilkan Pemasukan Bersih, Total Tabungan, Total Pengeluaran, dan Sisa Dana secara real-time.",
    descEn:
      "Use the month selector at the top right to switch periods, create a new month (+), or delete a period. The summary cards show Net Income, Total Savings, Total Expenses, and Unallocated Funds in real time.",
  },
  {
    id: "income",
    target: "income-section",
    icon: Wallet,
    badgeId: "Menu Dashboard",
    badgeEn: "Dashboard Menu",
    titleId: "3. Pemasukan & Potongan",
    titleEn: "3. Income & Deductions",
    descId:
      "Catat seluruh sumber pemasukan (Gaji, Bonus, dll.) dan potongan (KPR, Pajak, BPJS, atau cicilan kasbon). Potongan persentase bisa diarahkan ke total pemasukan atau ke sumber gaji tertentu.",
    descEn:
      "Record all income sources (Salary, Bonus, etc.) and deductions (Mortgage, Tax, Insurance, or loan installments). Percentage deductions can target total income or a specific income item.",
  },
  {
    id: "allocation",
    target: "allocation-table",
    icon: PiggyBank,
    badgeId: "Menu Dashboard",
    badgeEn: "Dashboard Menu",
    titleId: "4. Alokasi Tabungan & Pengeluaran",
    titleEn: "4. Savings & Expense Allocations",
    descId:
      "Bagi dana Anda ke pos Tabungan (maks. 100% dari Basis B) dan Pengeluaran (maks. 100% dari Basis C) menggunakan nominal tetap atau persentase. Centang item yang sudah ditransfer/dibayar.",
    descEn:
      "Distribute funds into Savings (up to 100% of Basis B) and Expenses (up to 100% of Basis C) using fixed amounts or percentages. Check off items once transferred or paid.",
  },
  {
    id: "todo",
    target: "todo-checklist",
    icon: CheckSquare,
    badgeId: "Menu Dashboard",
    badgeEn: "Dashboard Menu",
    titleId: "5. Checklist Awal Bulan",
    titleEn: "5. Monthly Checklist",
    descId:
      "Daftar tugas rutin awal bulan (misal: bayar listrik, transfer tabungan). Anda bisa mengatur template tugas di Pengaturan agar otomatis muncul setiap kali membuat periode baru.",
    descEn:
      "Routine start-of-month tasks (e.g. pay electricity, transfer savings). You can manage task templates in Settings so they automatically appear whenever you create a new period.",
  },
  {
    id: "kasbon",
    target: "nav-kasbon",
    icon: HandCoins,
    badgeId: "Menu Kasbon",
    badgeEn: "Loans Menu",
    titleId: "6. Kasbon Tabungan",
    titleEn: "6. Savings Loans (Kasbon)",
    descId:
      "Catat pinjaman internal dari pos tabungan Anda sendiri lengkap dengan tenor cicilan. Setiap pembayaran cicilan akan memperbarui sisa hutang, riwayat bayar, dan otomatis tercatat ke pengeluaran periode aktif.",
    descEn:
      "Track internal loans borrowed from your own savings buckets with installment terms. Each payment updates remaining balance, payment history, and automatically logs into the active period's expenses.",
  },
  {
    id: "simulation",
    target: "nav-simulation",
    icon: Calculator,
    badgeId: "Menu Simulasi",
    badgeEn: "Simulation Menu",
    titleId: "7. Simulasi Keuangan",
    titleEn: "7. Financial Simulation",
    descId:
      "Uji skenario perubahan gaji, potongan, atau target tabungan tanpa mengubah data periode asli. Skenario simulasi tersimpan lokal di browser Anda.",
    descEn:
      "Test salary, deduction, or savings scenarios without affecting your actual period data. Simulation scenarios are saved locally in your browser.",
  },
  {
    id: "settings",
    target: "nav-settings",
    icon: Settings,
    badgeId: "Menu Pengaturan",
    badgeEn: "Settings Menu",
    titleId: "8. Pengaturan & Install Sendiri",
    titleEn: "8. Settings & Self-Host",
    descId:
      "Kelola template To-Do Awal Bulan di menu Pengaturan. Ingin data tersimpan di database Cloudflare pribadi Anda? Buka menu Install Guide untuk panduan deploy gratis dalam 5 menit.",
    descEn:
      "Manage Start-of-Month To-Do templates in Settings. Want your data stored in your own private Cloudflare database? Open the Install Guide menu for a free 5-minute deployment guide.",
  },
];

export function CoachmarkTour({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const step = TOUR_STEPS[stepIndex];

  useEffect(() => {
    if (!open || !step?.target) {
      setRect(null);
      return;
    }

    const updateRect = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (!el) {
        setRect(null);
        return;
      }
      setRect(el.getBoundingClientRect());
    };

    const el = document.querySelector(`[data-tour="${step.target}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const timer = setTimeout(updateRect, 250);
      window.addEventListener("resize", updateRect);
      window.addEventListener("scroll", updateRect, true);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("resize", updateRect);
        window.removeEventListener("scroll", updateRect, true);
      };
    } else {
      setRect(null);
    }
  }, [open, stepIndex, step?.target]);

  if (!open) return null;

  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  function handleClose() {
    setStepIndex(0);
    onClose();
  }

  const pad = 8;

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      {/* Spotlight cutout or fallback backdrop */}
      {rect ? (
        <div
          className="fixed rounded-xl ring-2 ring-primary/80 transition-all duration-300 pointer-events-none"
          style={{
            top: Math.max(0, rect.top - pad),
            left: Math.max(0, rect.left - pad),
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.58)",
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" />
      )}

      {/* Coachmark Card */}
      <div className="fixed inset-x-0 bottom-4 sm:bottom-6 z-50 flex justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto w-full max-w-md rounded-xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2">
        {/* Progress bar */}
        <div className="h-1 w-full bg-secondary">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${((stepIndex + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {isEn ? step.badgeEn : step.badgeId}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
              aria-label={isEn ? "Close tour" : "Tutup panduan"}
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-foreground">
              {isEn ? step.titleEn : step.titleId}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isEn ? step.descEn : step.descId}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-5 py-3">
          <span className="text-[11px] font-mono text-muted-foreground">
            {stepIndex + 1} / {TOUR_STEPS.length}
          </span>
          <div className="flex items-center gap-2">
            {!isFirst && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStepIndex((i) => i - 1)}
              >
                <ChevronLeft className="size-3.5" />
                {isEn ? "Back" : "Kembali"}
              </Button>
            )}
            {isLast ? (
              <Button type="button" size="sm" onClick={handleClose}>
                {isEn ? "Finish" : "Selesai"}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setStepIndex((i) => i + 1)}
              >
                {isEn ? "Next" : "Lanjut"}
                <ChevronRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
