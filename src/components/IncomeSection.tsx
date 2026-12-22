"use client";

import { useState, useEffect, useMemo } from "react";
import { ArrowDownCircle, ArrowUpCircle, Check, Pencil, Plus, Trash2, Wallet, X } from "lucide-react";
import { useFeedback } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatIDR, formatThousands, parseThousands } from "@/lib/calculation";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useLanguage } from "@/lib/i18n";
import type { AllocationType, IncomeItem, IncomeType } from "@/lib/types";

type Props = {
  incomes: IncomeItem[];
  totalNetIncome: number;
  onToggleIsDone?: (id: string, isDone: boolean) => Promise<void>;
  onSaveBatch?: (incomes: any[]) => Promise<void>;
  onAdd?: (payload: {
    title: string;
    amount: number;
    type: IncomeType;
    deductionType?: AllocationType;
    percentageValue?: number;
    targetIncomeId?: string | null;
  }) => Promise<void>;
  onEdit?: (
    id: string,
    payload: {
      title: string;
      amount: number;
      type: IncomeType;
      deductionType?: AllocationType;
      percentageValue?: number;
      targetIncomeId?: string | null;
    },
  ) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
};

type EditForm = {
  title: string;
  type: IncomeType;
  deductionType: AllocationType;
  value: string;
  targetIncomeId: string;
};

type DraftIncomeItem = {
  id: string;
  title: string;
  type: IncomeType;
  deductionType: AllocationType;
  percentageValue?: number | null;
  amount: number;
  targetIncomeId?: string | null;
  isDone: boolean;
};

export function IncomeSection({ incomes, totalNetIncome, onToggleIsDone, onSaveBatch }: Props) {
  const { locale } = useLanguage();
  const { toast } = useFeedback();
  const isEn = locale === "en";
  const [isEditingSection, setIsEditingSection] = useState(false);
  const [draftIncomes, setDraftIncomes] = useState<DraftIncomeItem[]>([]);
  const [editingItem, setEditingItem] = useState<DraftIncomeItem | null>(null);
  const [form, setForm] = useState<EditForm>({
    title: "",
    type: "INCOME",
    deductionType: "FIXED",
    value: "0",
    targetIncomeId: "ALL",
  });
  const [submitting, setSubmitting] = useState(false);

  // Sync draft when entering edit mode or incomes change
  useEffect(() => {
    if (!isEditingSection) {
      setDraftIncomes(
        incomes.map((i) => ({
          id: i.id,
          title: i.title,
          type: i.type,
          deductionType: i.deductionType,
          percentageValue: i.percentageValue,
          amount: i.amount,
          targetIncomeId: i.targetIncomeId,
          isDone: i.isDone ?? false,
        })),
      );
    }
  }, [incomes, isEditingSection]);

  const currentItems = isEditingSection ? draftIncomes : incomes;
  const incomeItems = currentItems.filter((item) => item.type === "INCOME");
  const deductionItems = currentItems.filter((item) => item.type === "DEDUCTION");

  // Check if draft differs from prop incomes
  const isDirty = useMemo(() => {
    if (!isEditingSection) return false;
    if (draftIncomes.length !== incomes.length) return true;
    for (let i = 0; i < incomes.length; i++) {
      const orig = incomes[i];
      const draft = draftIncomes[i];
      if (!orig || !draft) return true;
      if (
        orig.id !== draft.id ||
        orig.title !== draft.title ||
        orig.type !== draft.type ||
        orig.deductionType !== draft.deductionType ||
        (orig.percentageValue ?? null) !== (draft.percentageValue ?? null) ||
        (orig.deductionType === "PERCENTAGE" ? false : orig.amount !== draft.amount) ||
        (orig.targetIncomeId ?? null) !== (draft.targetIncomeId ?? null)
      ) {
        return true;
      }
    }
    return false;
  }, [draftIncomes, incomes, isEditingSection]);

  function startEditing() {
    setDraftIncomes(
      incomes.map((i) => ({
        id: i.id,
        title: i.title,
        type: i.type,
        deductionType: i.deductionType,
        percentageValue: i.percentageValue,
        amount: i.amount,
        targetIncomeId: i.targetIncomeId,
        isDone: i.isDone ?? false,
      })),
    );
    setIsEditingSection(true);
  }

  function cancelEditing() {
    setDraftIncomes(
      incomes.map((i) => ({
        id: i.id,
        title: i.title,
        type: i.type,
        deductionType: i.deductionType,
        percentageValue: i.percentageValue,
        amount: i.amount,
        targetIncomeId: i.targetIncomeId,
        isDone: i.isDone ?? false,
      })),
    );
    setIsEditingSection(false);
  }

  async function handleSaveSection() {
    if (!onSaveBatch) return;
    setSubmitting(true);
    try {
      await onSaveBatch(draftIncomes);
      setIsEditingSection(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal menyimpan perubahan");
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(item: DraftIncomeItem) {
    setEditingItem(item);
    setForm({
      title: item.title,
      type: item.type,
      deductionType: item.type === "DEDUCTION" ? item.deductionType : "FIXED",
      value: String(
        item.type === "DEDUCTION" && item.deductionType === "PERCENTAGE"
          ? (item.percentageValue ?? 0)
          : item.amount,
      ),
      targetIncomeId: item.targetIncomeId ?? "ALL",
    });
  }

  function recalculateDraftDeductions(items: DraftIncomeItem[]): DraftIncomeItem[] {
    const basisA = items
      .filter((i) => i.type === "INCOME")
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    const incomeMap = new Map<string, number>();
    items.forEach((i) => {
      if (i.type === "INCOME" && i.id) {
        incomeMap.set(i.id, Number(i.amount) || 0);
      }
    });

    return items.map((i) => {
      if (i.type === "DEDUCTION" && i.deductionType === "PERCENTAGE") {
        let baseAmount = basisA;
        if (i.targetIncomeId && incomeMap.has(i.targetIncomeId)) {
          baseAmount = incomeMap.get(i.targetIncomeId)!;
        }
        const pct = i.percentageValue ?? 0;
        const newAmount = Math.round(((baseAmount * pct) / 100) * 100) / 100;
        return { ...i, amount: newAmount };
      }
      return i;
    });
  }

  function handleSaveEditItem(event: React.FormEvent) {
    event.preventDefault();
    if (!editingItem) return;
    if (!form.title.trim()) {
      toast("Judul wajib diisi");
      return;
    }
    const val = Number(form.value) || 0;
    setDraftIncomes((prev) => {
      const updated = prev.map((i) =>
        i.id === editingItem.id
          ? {
            ...i,
            title: form.title.trim(),
            type: form.type,
            deductionType: form.deductionType,
            percentageValue:
              form.deductionType === "PERCENTAGE" ? val : null,
            amount: form.deductionType === "PERCENTAGE" ? i.amount : val,
            targetIncomeId:
              form.type === "DEDUCTION"
                ? form.targetIncomeId === "ALL" || !form.targetIncomeId
                  ? null
                  : form.targetIncomeId
                : null,
          }
          : i,
      );
      return recalculateDraftDeductions(updated);
    });
    setEditingItem(null);
  }

  function handleDeleteDraftItem(item: DraftIncomeItem) {
    setDraftIncomes((prev) => {
      const filtered = prev.filter((i) => i.id !== item.id);
      return recalculateDraftDeductions(filtered);
    });
  }

  function handleAddDraftSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!addForm.title.trim()) return;
    const parsedVal = Number(addForm.value) || 0;
    const newItem: DraftIncomeItem = {
      id: crypto.randomUUID(),
      title: addForm.title.trim(),
      type: addForm.type,
      deductionType: addForm.deductionType,
      percentageValue: addForm.deductionType === "PERCENTAGE" ? parsedVal : null,
      amount: addForm.deductionType === "PERCENTAGE" ? 0 : parsedVal,
      targetIncomeId: addForm.type === "DEDUCTION" && addForm.targetIncomeId !== "ALL" ? addForm.targetIncomeId : null,
      isDone: false,
    };
    setDraftIncomes((prev) => recalculateDraftDeductions([...prev, newItem]));
    setAddOpen(false);
    setAddForm({
      title: "",
      type: "INCOME",
      deductionType: "FIXED",
      value: "",
      targetIncomeId: "ALL",
    });
  }

  function renderRows(items: (IncomeItem | DraftIncomeItem)[]) {
    return items.map((item) => (
      <TableRow key={item.id} className="group">
        <TableCell>
          {item.type === "INCOME" ? (
            <ArrowDownCircle className="size-4 text-primary" />
          ) : (
            <ArrowUpCircle className="size-4 text-destructive" />
          )}
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-2">
            <span>{item.title}</span>
            {item.type === "DEDUCTION" && item.targetIncomeId && (() => {
              const target = incomeItems.find((i) => i.id === item.targetIncomeId);
              return target ? (
                <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground dark:text-muted-foreground">
                  {target.title}
                </span>
              ) : null;
            })()}
          </div>
        </TableCell>
        <TableCell className="text-right tabular-nums">
          {formatIDR(item.amount)}
        </TableCell>
        {isEditingSection && (
          <TableCell className="w-20 text-right">
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label="Edit"
                onClick={() => openEdit(item as DraftIncomeItem)}
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-destructive"
                aria-label="Hapus"
                onClick={() => handleDeleteDraftItem(item as DraftIncomeItem)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </TableCell>
        )}
      </TableRow>
    ));
  }

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    title: "",
    type: "INCOME" as IncomeType,
    deductionType: "FIXED" as AllocationType,
    value: "",
    targetIncomeId: "ALL",
  });

  return (
    <Card className={isEditingSection ? "ring-2 ring-emerald-500/20 border-emerald-500/30" : ""}>
      <CardHeader className="flex flex-col gap-1.5 p-6 pb-2">
        <div className="flex items-center justify-between gap-4 w-full">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Wallet className="size-4 text-primary" /> {isEn ? "Income & Deductions" : "Pemasukan & Potongan"}
          </CardTitle>
          <div className="flex items-center gap-2 shrink-0">
            {isEditingSection ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-md gap-1 text-xs"
                  onClick={() => setAddOpen(true)}
                >
                  <Plus className="size-3.5" /> Tambah Item
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 rounded-md gap-1 text-xs text-muted-foreground hover:text-foreground"
                  onClick={cancelEditing}
                  disabled={submitting}
                >
                  <X className="size-3.5" /> Batal
                </Button>
                <Button
                  size="sm"
                  className="h-8 rounded-md gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs disabled:opacity-50 disabled:pointer-events-none"
                  onClick={handleSaveSection}
                  disabled={submitting || !isDirty}
                >
                  <Check className="size-3.5" /> {submitting ? "Menyimpan..." : "Simpan"}
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-slate-100"
                title="Edit Section"
                onClick={startEditing}
              >
                <Pencil className="size-4" />
              </Button>
            )}
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {isEditingSection
            ? "Mode edit aktif. Tambah, ubah, atau hapus item di bawah lalu simpan."
            : isEn ? "Where money comes in — and what is deducted upfront." : "Dari mana uang masuk — dan apa yang langsung dipotong."}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>{isEn ? "Income" : "Pemasukan"}</TableHead>
              <TableHead className="text-right">{isEn ? "Amount" : "Nominal"}</TableHead>
              {isEditingSection && <TableHead className="w-20" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {renderRows(incomeItems)}
            {incomeItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={isEditingSection ? 4 : 3} className="text-center text-muted-foreground">
                  Belum ada item pemasukan
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>{isEn ? "Deductions" : "Potongan"}</TableHead>
              <TableHead className="text-right">{isEn ? "Amount" : "Nominal"}</TableHead>
              <TableHead className={isEditingSection ? "w-20" : "w-10"} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {deductionItems.map((item) => {
              const targetItem = incomeItems.find((inc) => inc.id === item.targetIncomeId);
              const isDone = !isEditingSection && Boolean(item.isDone);

              return (
                <TableRow key={item.id} className="group">
                  <TableCell>
                    <ArrowUpCircle className="size-4 text-destructive" />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-medium ${isDone ? "text-muted-foreground line-through" : ""}`}>
                        {item.title}
                      </span>
                      {item.deductionType === "PERCENTAGE" ? (
                        <div className="flex items-center gap-1">
                          <Badge variant="secondary" className="px-1.5 py-0 text-[11px] font-semibold text-secondary-foreground bg-secondary">
                            {item.percentageValue}%
                          </Badge>
                          <Badge variant="outline" className="text-[10px] text-muted-foreground border-slate-200">
                            {targetItem ? targetItem.title : "Semua Pemasukan"}
                          </Badge>
                        </div>
                      ) : (
                        <Badge variant="outline" className="px-1.5 py-0 text-[11px] font-semibold text-muted-foreground border-border">
                          $
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className={`text-right tabular-nums font-semibold ${isDone ? "text-muted-foreground line-through" : ""}`}>
                    {formatIDR(item.amount)}
                  </TableCell>
                  {!isEditingSection ? (
                    <TableCell className="w-10 text-right">
                      <div className="flex justify-end items-center">
                        <Checkbox
                          checked={isDone}
                          onCheckedChange={(checked) => onToggleIsDone?.(item.id, Boolean(checked))}
                          aria-label={`Tandai ${item.title} selesai`}
                        />
                      </div>
                    </TableCell>
                  ) : (
                    <TableCell className="w-20 text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label="Edit"
                          onClick={() => openEdit(item as DraftIncomeItem)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          aria-label="Hapus"
                          onClick={() => handleDeleteDraftItem(item as DraftIncomeItem)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
            {deductionItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                  Belum ada item potongan
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      <Dialog open={editingItem !== null} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent className="sm:max-w-md rounded-lg border border-border bg-card p-0 shadow-2xl backdrop-blur-xl overflow-hidden">
          <form onSubmit={handleSaveEditItem} noValidate className="flex flex-col flex-1">
            <DialogHeader className="p-6 pb-2 border-b border-slate-100">
              <DialogTitle className="text-xl font-bold text-foreground">Edit Item</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Ubah informasi item. Perubahan akan disimpan saat Anda menekan Simpan Section.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 p-6 py-4">
              <div className="space-y-2">
                <Label htmlFor="income-edit-title">Judul Item</Label>
                <Input
                  id="income-edit-title"
                  className="rounded-md border-border"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="income-edit-type">Jenis</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) =>
                    setForm({ ...form, type: value as IncomeType })
                  }
                >
                  <SelectTrigger id="income-edit-type" className="rounded-md border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    <SelectItem value="INCOME">{isEn ? "Income" : "Pemasukan"}</SelectItem>
                    <SelectItem value="DEDUCTION">{isEn ? "Deductions" : "Potongan"}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.type === "DEDUCTION" && (
                <div className="space-y-2">
                  <Label htmlFor="income-edit-deduction-type">Cara Potong</Label>
                  <Select
                    value={form.deductionType}
                    onValueChange={(value) =>
                      setForm({ ...form, deductionType: value as AllocationType })
                    }
                  >
                    <SelectTrigger id="income-edit-deduction-type" className="rounded-md border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="PERCENTAGE">Persen (%)</SelectItem>
                      <SelectItem value="FIXED">Nominal Tetap ($)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="income-edit-value">
                  {form.type === "DEDUCTION" && form.deductionType === "PERCENTAGE"
                    ? "Persentase (%)"
                    : "Nominal (Rp)"}
                </Label>
                <Input
                  id="income-edit-value"
                  type={form.type === "DEDUCTION" && form.deductionType === "PERCENTAGE" ? "number" : "text"}
                  inputMode={form.type === "DEDUCTION" && form.deductionType === "PERCENTAGE" ? "decimal" : "numeric"}
                  min={0}
                  step="any"
                  className="rounded-md border-border"
                  value={form.type === "DEDUCTION" && form.deductionType === "PERCENTAGE" ? form.value : formatThousands(form.value)}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      value: form.type === "DEDUCTION" && form.deductionType === "PERCENTAGE"
                        ? event.target.value
                        : parseThousands(event.target.value),
                    })
                  }
                />
              </div>
              {form.type === "DEDUCTION" && (
                <div className="space-y-2">
                  <Label htmlFor="income-edit-target">Sumber Pemasukan Target</Label>
                  <Select
                    value={form.targetIncomeId}
                    onValueChange={(value) =>
                      setForm({ ...form, targetIncomeId: value })
                    }
                  >
                    <SelectTrigger id="income-edit-target" className="rounded-md border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="ALL">
                        Semua Pemasukan (Total Basis A)
                      </SelectItem>
                      {incomeItems.map((inc) => (
                        <SelectItem key={inc.id} value={inc.id}>
                          {inc.title} ({formatIDR(inc.amount)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter className="p-5 px-6 pb-6 border-t border-border bg-muted/40 rounded-b-lg">
              <Button type="submit" className="rounded-md px-6 py-2.5 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground">
                Perbarui Item
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Modal Add Item */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md rounded-lg border border-border bg-card p-0 shadow-2xl backdrop-blur-xl overflow-hidden">
          <form id="add-income-form" onSubmit={handleAddDraftSubmit} noValidate className="flex flex-col flex-1">
            <DialogHeader className="p-6 pb-2 border-b border-slate-100">
              <DialogTitle className="text-xl font-bold text-foreground">Tambah Pemasukan / Potongan</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Item baru akan otomatis dikalkulasi ke dalam periode bulan ini.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 p-6 py-4">
              <div className="space-y-2">
                <Label>Kategori Item</Label>
                <Select
                  value={addForm.type}
                  onValueChange={(val) =>
                    setAddForm({ ...addForm, type: val as IncomeType })
                  }
                >
                  <SelectTrigger className="rounded-md border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    <SelectItem value="INCOME">{isEn ? "Income" : "Pemasukan"}</SelectItem>
                    <SelectItem value="DEDUCTION">{isEn ? "Deductions" : "Potongan"}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="income-add-title">Judul Item</Label>
                <Input
                  id="income-add-title"
                  placeholder="e.g. Gaji Pokok, Bonus, Zakat"
                  className="rounded-md border-border"
                  value={addForm.title}
                  onChange={(e) =>
                    setAddForm({ ...addForm, title: e.target.value })
                  }
                />
              </div>

              {addForm.type === "DEDUCTION" && (
                <div className="space-y-2">
                  <Label>Tipe Potongan</Label>
                  <Select
                    value={addForm.deductionType}
                    onValueChange={(val) =>
                      setAddForm({ ...addForm, deductionType: val as AllocationType })
                    }
                  >
                    <SelectTrigger className="rounded-md border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="PERCENTAGE">Persen (%)</SelectItem>
                      <SelectItem value="FIXED">Nominal Tetap ($)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="income-add-value">
                  {addForm.type === "DEDUCTION" && addForm.deductionType === "PERCENTAGE"
                    ? "Persentase (%)"
                    : "Nominal (Rp)"}
                </Label>
                <Input
                  id="income-add-value"
                  type={addForm.type === "DEDUCTION" && addForm.deductionType === "PERCENTAGE" ? "number" : "text"}
                  inputMode={addForm.type === "DEDUCTION" && addForm.deductionType === "PERCENTAGE" ? "decimal" : "numeric"}
                  min={0}
                  step="any"
                  placeholder={addForm.type === "DEDUCTION" && addForm.deductionType === "PERCENTAGE" ? "2.5" : "5.000.000"}
                  className="rounded-md border-border"
                  value={addForm.type === "DEDUCTION" && addForm.deductionType === "PERCENTAGE" ? addForm.value : formatThousands(addForm.value)}
                  onChange={(e) =>
                    setAddForm({
                      ...addForm,
                      value: addForm.type === "DEDUCTION" && addForm.deductionType === "PERCENTAGE"
                        ? e.target.value
                        : parseThousands(e.target.value),
                    })
                  }
                />
              </div>

              {addForm.type === "DEDUCTION" && (
                <div className="space-y-2">
                  <Label>Sumber Pemasukan Target</Label>
                  <Select
                    value={addForm.targetIncomeId}
                    onValueChange={(val) =>
                      setAddForm({ ...addForm, targetIncomeId: val })
                    }
                  >
                    <SelectTrigger className="rounded-md border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="ALL">Semua Pemasukan (Basis A)</SelectItem>
                      {incomeItems.map((inc) => (
                        <SelectItem key={inc.id} value={inc.id}>
                          {inc.title} ({formatIDR(inc.amount)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </form>
          <DialogFooter className="p-5 px-6 pb-6 border-t border-border bg-muted/40 rounded-b-lg">
            <Button type="submit" form="add-income-form" className="rounded-md px-6 py-2.5 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground" disabled={submitting}>
              Tambah Item
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
