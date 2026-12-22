"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatMonthYear } from "@/lib/calculation";
import { useLanguage } from "@/lib/i18n";
import type { PeriodSummary } from "@/lib/types";

type Props = {
  periods: PeriodSummary[];
  currentMonthYear: string;
  onSelect: (monthYear: string) => void;
  onNewPeriod: () => void;
  onDeletePeriod: () => void;
};

export function MonthSelector({
  periods,
  currentMonthYear,
  onSelect,
  onNewPeriod,
  onDeletePeriod,
}: Props) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  return (
    <div className="flex items-center gap-2">
      <Select value={currentMonthYear} onValueChange={onSelect}>
        <SelectTrigger className="w-[210px] rounded-md border-border shadow-xs font-semibold" aria-label={isEn ? "Select month" : "Pilih bulan"}>
          <SelectValue placeholder={isEn ? "Select month" : "Pilih bulan"} />
        </SelectTrigger>
        <SelectContent className="rounded-lg">
          {periods.map((period) => (
            <SelectItem key={period.id} value={period.monthYear}>
              {formatMonthYear(period.monthYear)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        size="icon"
        className="size-9 rounded-md border-border shadow-xs hover:bg-accent hover:text-foreground transition-all"
        onClick={onNewPeriod}
        aria-label={isEn ? "Create new period" : "Buat periode baru"}
        title={isEn ? "Create New Period" : "Buat Periode Baru"}
      >
        <Plus className="size-4" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-9 rounded-md border-border shadow-xs hover:bg-rose-50 hover:border-rose-300 transition-all disabled:opacity-40"
        onClick={onDeletePeriod}
        disabled={!currentMonthYear}
        aria-label={isEn ? "Delete this period" : "Hapus periode ini"}
        title={
          currentMonthYear
            ? `${isEn ? "Delete period" : "Hapus periode"} ${formatMonthYear(currentMonthYear)}`
            : isEn ? "Delete period" : "Hapus periode"
        }
      >
        <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
      </Button>
    </div>
  );
}
