"use client";

import { useState } from "react";
import { BanknoteArrowDown, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatThousands, parseThousands } from "@/lib/calculation";
import type {
  DraftAllocation,
  DraftIncome,
  InternalLoan,
  NewPeriodPayload,
  PeriodSnapshot,
} from "@/lib/types";

type Props = {
  onOpenChange: (open: boolean) => void;
  previous: PeriodSnapshot | null;
  activeLoans?: InternalLoan[];
  onCreate: (payload: NewPeriodPayload) => Promise<void>;
};

function nextMonthYear(monthYear: string | undefined): string {
  if (!monthYear) return "";
  const [year, month] = monthYear.split("-").map(Number);
  const date = new Date(year, month, 1); // month is 1-based here -> next month
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

const newId = () => crypto.randomUUID();

/**
 * Mounted only while the dialog is open, so the draft is prefilled from
 * the previous month's snapshot and active internal loans at mount time.
 */
export function NewPeriodDialog({ onOpenChange, previous, activeLoans = [], onCreate }: Props) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [monthYear, setMonthYear] = useState(() =>
    nextMonthYear(previous?.monthYear),
  );
  const [incomes, setIncomes] = useState<DraftIncome[]>(() => {
    const result: DraftIncome[] = [];
    const idMap = new Map<string, string>();

    if (previous?.incomes) {
      const lunasLoanPrefixes = activeLoans
        .filter((l) => l.status === "LUNAS")
        .map((l) => `kasbon: ${l.itemName.trim().toLowerCase()}`);

      const filteredPrevious = previous.incomes.filter((item) => {
        if (item.type !== "DEDUCTION") return true;
        const lowerTitle = item.title.trim().toLowerCase();
        return !lunasLoanPrefixes.some((prefix) => lowerTitle.startsWith(prefix));
      });

      const mapped = filteredPrevious.map((item) => {
        const draftId = newId();
        idMap.set(item.id, draftId);
        return {
          id: draftId,
          title: item.title,
          type: item.type,
          deductionType: item.type === "DEDUCTION" ? item.deductionType : "FIXED",
          value: String(
            item.type === "DEDUCTION" && item.deductionType === "PERCENTAGE"
              ? (item.percentageValue ?? 0)
              : item.amount,
          ),
          targetIncomeId: item.targetIncomeId ?? "ALL",
        };
      });

      for (const item of mapped) {
        let targetId = "ALL";
        if (item.targetIncomeId && item.targetIncomeId !== "ALL" && idMap.has(item.targetIncomeId)) {
          targetId = idMap.get(item.targetIncomeId)!;
        }
        result.push({
          ...item,
          targetIncomeId: targetId,
        });
      }
    }

    // Auto-populate active unpaid internal loans as FIXED deductions if not already present
    const unpaidLoans = activeLoans.filter((l) => l.status === "BELUM_LUNAS");
    for (const loan of unpaidLoans) {
      const nextMonthNumber = loan.paidMonths + 1;
      const loanTitle = `Kasbon: ${loan.itemName} (${loan.sourceName}) [${nextMonthNumber}/${loan.termMonths}]`;

      // Check if an item with similar loan name already exists in previous deductions
      const alreadyExists = result.some(
        (item) =>
          item.type === "DEDUCTION" &&
          (item.title.trim().toLowerCase() === loanTitle.trim().toLowerCase() ||
            item.title.trim().toLowerCase().startsWith(`kasbon: ${loan.itemName.trim().toLowerCase()}`)),
      );

      if (!alreadyExists) {
        result.push({
          id: newId(),
          title: loanTitle,
          type: "DEDUCTION",
          deductionType: "FIXED",
          value: String(loan.monthlyInstallment),
          targetIncomeId: "ALL",
        });
      }
    }

    return result;
  });
  const [allocations, setAllocations] = useState<DraftAllocation[]>(() =>
    previous?.allocations.map((allocation) => ({
      id: newId(),
      title: allocation.title,
      group: allocation.group,
      allocationType: allocation.allocationType,
      value: String(
        allocation.allocationType === "PERCENTAGE"
          ? (allocation.percentageValue ?? 0)
          : allocation.allocatedAmount,
      ),
    })) ?? [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!monthYear) {
      setError(isEn ? "Please select month first" : "Pilih bulan terlebih dahulu");
      return;
    }
    setSubmitting(true);
    try {
      await onCreate({
        monthYear,
        incomes: incomes
          .filter((item) => item.title.trim())
          .map((item) => ({
            id: item.id,
            title: item.title.trim(),
            type: item.type,
            amount: Number(item.value) || 0,
            deductionType: item.deductionType,
            percentageValue:
              item.deductionType === "PERCENTAGE"
                ? Number(item.value) || 0
                : null,
            targetIncomeId:
              item.type === "DEDUCTION"
                ? item.targetIncomeId === "ALL" || !item.targetIncomeId
                  ? null
                  : item.targetIncomeId
                : null,
          })),
        allocationSettings: allocations
          .filter((item) => item.title.trim())
          .map((item) => ({
            title: item.title.trim(),
            group: item.group,
            allocationType: item.allocationType,
            percentageValue:
              item.allocationType === "PERCENTAGE"
                ? Number(item.value) || 0
                : null,
            fixedValue:
              item.allocationType === "FIXED" ? Number(item.value) || 0 : null,
          })),
        // todos are NOT sent: the API seeds them from the active
        // "To-Do Awal Bulan" templates automatically.
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : isEn ? "Failed to create period" : "Gagal membuat periode");
    } finally {
      setSubmitting(false);
    }
  }

  const draftIncomeItems = incomes.filter((item) => item.type === "INCOME");

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-2xl rounded-lg border border-border bg-card p-0 shadow-2xl backdrop-blur-xl overflow-hidden">
        {/* noValidate: step mismatches on prefilled derived percentages must
            not silently block submission — we validate manually instead. */}
        <form id="new-period-form" onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">
          <DialogHeader className="p-6 pb-2 shrink-0 border-b border-border">
            <DialogTitle className="text-xl font-bold text-foreground">
              {isEn ? "Create New Period" : "Buat Periode Baru"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {isEn
                ? `Initial values copied from ${previous ? `period ${previous.monthYear}` : "an empty template"}. Monthly To-Do is auto-generated from your templates. All calculations are snapshotted for this month without altering historical data.`
                : `Nilai awal disalin dari ${previous ? `periode ${previous.monthYear}` : "template kosong"}. To-Do Awal Bulan otomatis dibuat dari daftar template yang sudah diatur. Semua perhitungan di-snapshot untuk bulan ini dan tidak mengubah data historis.`}
            </DialogDescription>
          </DialogHeader>

          {/* Scrollable Inner Body with Inner Edge Fade Blur */}
          <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-6 [mask-image:linear-gradient(to_bottom,transparent_0%,black_16px,black_calc(100%-16px),transparent_100%)]">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-foreground">
                {isEn ? "Select Month & Year" : "Pilih Bulan & Tahun Periode"}
              </Label>
              <div className="grid grid-cols-2 gap-3">
                {/* Month Dropdown */}
                <Select
                  value={monthYear ? monthYear.split("-")[1] : ""}
                  onValueChange={(m) => {
                    const currentYear = monthYear ? monthYear.split("-")[0] : String(new Date().getFullYear());
                    setMonthYear(`${currentYear}-${m}`);
                  }}
                >
                  <SelectTrigger className="w-full rounded-md border-border font-semibold shadow-xs">
                    <SelectValue placeholder={isEn ? "Select Month" : "Pilih Bulan"} />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    {[
                      { value: "01", label: isEn ? "January" : "Januari" },
                      { value: "02", label: isEn ? "February" : "Februari" },
                      { value: "03", label: isEn ? "March" : "Maret" },
                      { value: "04", label: isEn ? "April" : "April" },
                      { value: "05", label: isEn ? "May" : "Mei" },
                      { value: "06", label: isEn ? "June" : "Juni" },
                      { value: "07", label: isEn ? "July" : "Juli" },
                      { value: "08", label: isEn ? "August" : "Agustus" },
                      { value: "09", label: isEn ? "September" : "September" },
                      { value: "10", label: isEn ? "October" : "Oktober" },
                      { value: "11", label: isEn ? "November" : "November" },
                      { value: "12", label: isEn ? "December" : "Desember" },
                    ].map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Year Dropdown */}
                <Select
                  value={monthYear ? monthYear.split("-")[0] : String(new Date().getFullYear())}
                  onValueChange={(y) => {
                    const currentMonth = monthYear ? monthYear.split("-")[1] : "01";
                    setMonthYear(`${y}-${currentMonth}`);
                  }}
                >
                  <SelectTrigger className="w-full rounded-md border-border font-semibold shadow-xs">
                    <SelectValue placeholder={isEn ? "Select Year" : "Pilih Tahun"} />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    {Array.from({ length: 7 }, (_, i) => {
                      const yr = String(new Date().getFullYear() - 1 + i);
                      return (
                        <SelectItem key={yr} value={yr}>
                          {yr}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {(
              [
                {
                  type: "INCOME",
                  label: isEn ? "Income" : "Pemasukan",
                  desc: isEn ? "Where money comes in." : "Dari mana uang masuk.",
                },
                {
                  type: "DEDUCTION",
                  label: isEn ? "Deductions" : "Potongan",
                  desc: isEn ? "Directly deducted from income." : "Apa yang langsung dipotong dari pemasukan.",
                },
              ] as const
            ).map((section) => {
              const rows = incomes.filter((item) => item.type === section.type);
              return (
                <section key={section.type} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-semibold text-foreground">{section.label}</Label>
                      <p className="text-[11px] text-muted-foreground">{section.desc}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        // new rows rise to the top of their section
                        setIncomes((prev) => [
                          {
                            id: newId(),
                            title: "",
                            type: section.type,
                            deductionType: "FIXED",
                            value: "0",
                            targetIncomeId: "ALL",
                          },
                          ...prev,
                        ])
                      }
                    >
                      <Plus /> {isEn ? "Add" : 'Tambah'}
                    </Button>
                  </div>
                  {rows.map((item) => (
                    <div key={item.id} className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-2.5">
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder={isEn ? "Title" : "Judul"}
                          value={item.title}
                          onChange={(event) =>
                            setIncomes((prev) =>
                              prev.map((row) =>
                                row.id === item.id
                                  ? { ...row, title: event.target.value }
                                  : row,
                              ),
                            )
                          }
                        />
                        {section.type === "DEDUCTION" && (
                          <button
                            type="button"
                            title="Pilih sumber potongan"
                            className={`p-1.5 rounded-lg transition-all cursor-pointer shrink-0 ${item.targetIncomeId && item.targetIncomeId !== "ALL"
                              ? "text-emerald-600 hover:text-emerald-700 bg-emerald-50/80"
                              : "text-muted-foreground hover:text-muted-foreground hover:bg-slate-100/60"
                              }`}
                            onClick={() =>
                              setIncomes((prev) =>
                                prev.map((row) => {
                                  if (row.id !== item.id) return row;
                                  const isCurrentlySpecific = row.targetIncomeId && row.targetIncomeId !== "ALL";
                                  return {
                                    ...row,
                                    targetIncomeId: isCurrentlySpecific
                                      ? "ALL"
                                      : (draftIncomeItems[0]?.id ?? "ALL"),
                                  };
                                }),
                              )
                            }
                          >
                            <BanknoteArrowDown className="size-5" />
                          </button>
                        )}
                        {section.type === "DEDUCTION" && (
                          <Select
                            value={item.deductionType}
                            onValueChange={(value) =>
                              setIncomes((prev) =>
                                prev.map((row) =>
                                  row.id === item.id
                                    ? {
                                      ...row,
                                      deductionType:
                                        value as DraftIncome["deductionType"],
                                    }
                                    : row,
                                ),
                              )
                            }
                          >
                            <SelectTrigger className="w-16 rounded-md border-border px-2 justify-between">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-lg min-w-16">
                              <SelectItem value="PERCENTAGE">
                                <span className="font-bold text-primary">%</span>
                              </SelectItem>
                              <SelectItem value="FIXED">
                                <span className="font-bold text-foreground">$</span>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                        <Input
                          type={section.type === "DEDUCTION" && item.deductionType === "PERCENTAGE" ? "number" : "text"}
                          inputMode={section.type === "DEDUCTION" && item.deductionType === "PERCENTAGE" ? "decimal" : "numeric"}
                          min={0}
                          step="any"
                          className="w-32 rounded-md"
                          value={section.type === "DEDUCTION" && item.deductionType === "PERCENTAGE" ? item.value : formatThousands(item.value)}
                          onChange={(event) =>
                            setIncomes((prev) =>
                              prev.map((row) =>
                                row.id === item.id
                                  ? {
                                    ...row,
                                    value: section.type === "DEDUCTION" && row.deductionType === "PERCENTAGE"
                                      ? event.target.value
                                      : parseThousands(event.target.value),
                                  }
                                  : row,
                              ),
                            )
                          }
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() =>
                            setIncomes((prev) =>
                              prev.filter((row) => row.id !== item.id),
                            )
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      {section.type === "DEDUCTION" && item.targetIncomeId && item.targetIncomeId !== "ALL" && (
                        <div className="flex items-center gap-2 text-xs pt-1.5 border-t border-slate-200/50">
                          <span className="text-muted-foreground font-medium shrink-0">
                            {isEn ? "Income Source:" : "Sumber Pemasukan:"}
                          </span>
                          <Select
                            value={
                              draftIncomeItems.some((inc) => inc.id === item.targetIncomeId)
                                ? item.targetIncomeId
                                : (draftIncomeItems[0]?.id ?? "ALL")
                            }
                            onValueChange={(value) =>
                              setIncomes((prev) =>
                                prev.map((row) =>
                                  row.id === item.id
                                    ? { ...row, targetIncomeId: value }
                                    : row,
                                ),
                              )
                            }
                          >
                            <SelectTrigger className="h-8 text-xs rounded-md border-border">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-lg">
                              {draftIncomeItems.map((inc) => (
                                <SelectItem key={inc.id} value={inc.id}>
                                  {inc.title || "Pemasukan Tanpa Judul"}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              );
            })}

            {(
              [
                {
                  group: "TABUNGAN",
                  label: isEn ? "Saving Allocation" : "Alokasi Tabungan",
                  desc: isEn ? "Allocation is taken from net income (After Deduction)" : "Alokasi diambil dari pemasukan bersih (setelah potongan)",
                },
                {
                  group: "PENGELUARAN",
                  label: isEn ? "Expense Allocation" : "Alokasi Pengeluaran",
                  desc: isEn ? "Allocation after savings are secured" : "Alokasi setelah tabungan diamankan",
                },
              ] as const
            ).map((section) => {
              const rows = allocations.filter(
                (item) => item.group === section.group,
              );
              return (
                <section key={section.group} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-semibold text-foreground">{section.label}</Label>
                      <p className="text-[11px] text-muted-foreground">{section.desc}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="rounded-md text-xs text-muted-foreground hover:text-foreground"
                      onClick={() =>
                        // new rows rise to the top of their section
                        setAllocations((prev) => [
                          {
                            id: newId(),
                            title: "",
                            group: section.group,
                            allocationType: "PERCENTAGE",
                            value: "0",
                          },
                          ...prev,
                        ])
                      }
                    >
                      <Plus className="size-3.5" /> {isEn ? "Add" : "Tambah"}
                    </Button>
                  </div>
                  {rows.map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <Input
                        placeholder={isEn ? "Title" : "Judul"}
                        className="rounded-md border-border"
                        value={item.title}
                        onChange={(event) =>
                          setAllocations((prev) =>
                            prev.map((row) =>
                              row.id === item.id
                                ? { ...row, title: event.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                      <Select
                        value={item.allocationType}
                        onValueChange={(value) =>
                          setAllocations((prev) =>
                            prev.map((row) =>
                              row.id === item.id
                                ? {
                                  ...row,
                                  allocationType:
                                    value as DraftAllocation["allocationType"],
                                }
                                : row,
                            ),
                          )
                        }
                      >
                        <SelectTrigger className="w-16 rounded-md border-border px-2 justify-between">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-lg min-w-16">
                          <SelectItem value="PERCENTAGE">
                            <span className="font-bold text-blue-700">%</span>
                          </SelectItem>
                          <SelectItem value="FIXED">
                            <span className="font-bold text-foreground">$</span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        type={item.allocationType === "PERCENTAGE" ? "number" : "text"}
                        inputMode={item.allocationType === "PERCENTAGE" ? "decimal" : "numeric"}
                        min={0}
                        step="any"
                        className="w-32 rounded-md"
                        value={item.allocationType === "PERCENTAGE" ? item.value : formatThousands(item.value)}
                        onChange={(event) =>
                          setAllocations((prev) =>
                            prev.map((row) =>
                              row.id === item.id
                                ? {
                                  ...row,
                                  value: row.allocationType === "PERCENTAGE"
                                    ? event.target.value
                                    : parseThousands(event.target.value),
                                }
                                : row,
                            ),
                          )
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() =>
                          setAllocations((prev) =>
                            prev.filter((row) => row.id !== item.id),
                          )
                        }
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </section>
              );
            })}

            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        </form>
        <DialogFooter className="p-5 px-6 pb-6 shrink-0 border-t border-border bg-muted/40 rounded-b-lg">
          <Button type="submit" form="new-period-form" className="rounded-md px-6 py-2.5 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground" disabled={submitting}>
            {submitting ? (isEn ? "Saving..." : "Menyimpan...") : (isEn ? "Create Period" : "Buat Periode")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
