"use client";

import { useState, useEffect, useMemo } from "react";
import { Check, Pencil, PiggyBank, Plus, ReceiptText, Trash2, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { useFeedback } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatIDR, formatThousands, parseThousands } from "@/lib/calculation";
import type { PeriodSnapshot } from "@/lib/types";
import type { AllocationType, BudgetAllocation, GroupType } from "@/lib/types";

type EditPayload = {
  title: string;
  group: GroupType;
  allocationType: AllocationType;
  percentageValue?: number;
  fixedValue?: number;
};

import { Checkbox } from "@/components/ui/checkbox";

type Props = {
  allocations: PeriodSnapshot["allocations"];
  onToggleIsDone?: (id: string, isDone: boolean) => Promise<void>;
  onSaveBatch?: (allocations: any[]) => Promise<void>;
  onAdd?: (payload: EditPayload) => Promise<void>;
  onEdit?: (id: string, payload: EditPayload) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
};

type EditForm = {
  title: string;
  group: GroupType;
  allocationType: AllocationType;
  value: string;
};

type DraftAllocationItem = {
  id: string;
  title: string;
  group: GroupType;
  allocationType: AllocationType;
  percentageValue?: number | null;
  allocatedAmount: number;
  isDone: boolean;
};

export function AllocationTable({ allocations, onToggleIsDone, onSaveBatch }: Props) {
  const { locale } = useLanguage();
  const { toast } = useFeedback();
  const isEn = locale === "en";
  const [isEditingSection, setIsEditingSection] = useState(false);
  const [draftAllocations, setDraftAllocations] = useState<DraftAllocationItem[]>([]);
  const [editingItem, setEditingItem] = useState<DraftAllocationItem | null>(null);
  const [form, setForm] = useState<EditForm>({
    title: "",
    group: "TABUNGAN",
    allocationType: "PERCENTAGE",
    value: "0",
  });
  const [submitting, setSubmitting] = useState(false);

  // Sync draft when entering edit mode or allocations change
  useEffect(() => {
    if (!isEditingSection) {
      setDraftAllocations(
        allocations.map((a) => ({
          id: a.id,
          title: a.title,
          group: a.group,
          allocationType: a.allocationType,
          percentageValue: a.percentageValue,
          allocatedAmount: a.allocatedAmount,
          isDone: a.isDone ?? false,
        })),
      );
    }
  }, [allocations, isEditingSection]);

  const currentAllocations = isEditingSection ? draftAllocations : allocations;
  const tabungan = currentAllocations.filter((a) => a.group === "TABUNGAN");
  const pengeluaran = currentAllocations.filter((a) => a.group === "PENGELUARAN");

  // Check if draft differs from prop allocations
  const isDirty = useMemo(() => {
    if (!isEditingSection) return false;
    if (draftAllocations.length !== allocations.length) return true;
    for (let i = 0; i < allocations.length; i++) {
      const orig = allocations[i];
      const draft = draftAllocations[i];
      if (!orig || !draft) return true;
      if (
        orig.id !== draft.id ||
        orig.title !== draft.title ||
        orig.group !== draft.group ||
        orig.allocationType !== draft.allocationType ||
        (orig.percentageValue ?? null) !== (draft.percentageValue ?? null) ||
        (orig.allocationType === "PERCENTAGE" ? false : orig.allocatedAmount !== draft.allocatedAmount)
      ) {
        return true;
      }
    }
    return false;
  }, [draftAllocations, allocations, isEditingSection]);

  function startEditing() {
    setDraftAllocations(
      allocations.map((a) => ({
        id: a.id,
        title: a.title,
        group: a.group,
        allocationType: a.allocationType,
        percentageValue: a.percentageValue,
        allocatedAmount: a.allocatedAmount,
        isDone: a.isDone ?? false,
      })),
    );
    setIsEditingSection(true);
  }

  function cancelEditing() {
    setDraftAllocations(
      allocations.map((a) => ({
        id: a.id,
        title: a.title,
        group: a.group,
        allocationType: a.allocationType,
        percentageValue: a.percentageValue,
        allocatedAmount: a.allocatedAmount,
        isDone: a.isDone ?? false,
      })),
    );
    setIsEditingSection(false);
  }

  async function handleSaveSection() {
    if (!onSaveBatch) return;
    setSubmitting(true);
    try {
      await onSaveBatch(draftAllocations);
      setIsEditingSection(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal menyimpan perubahan");
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(allocation: DraftAllocationItem) {
    setEditingItem(allocation);
    setForm({
      title: allocation.title,
      group: allocation.group,
      allocationType: allocation.allocationType,
      value: String(
        allocation.allocationType === "PERCENTAGE"
          ? (allocation.percentageValue ?? 0)
          : allocation.allocatedAmount,
      ),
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
    setDraftAllocations((prev) =>
      prev.map((a) =>
        a.id === editingItem.id
          ? {
            ...a,
            title: form.title.trim(),
            group: form.group,
            allocationType: form.allocationType,
            percentageValue:
              form.allocationType === "PERCENTAGE" ? val : null,
            allocatedAmount:
              form.allocationType === "FIXED" ? val : a.allocatedAmount,
          }
          : a,
      ),
    );
    setEditingItem(null);
  }

  function handleDeleteDraftItem(allocation: DraftAllocationItem) {
    setDraftAllocations((prev) => prev.filter((a) => a.id !== allocation.id));
  }

  function renderRows(rows: (BudgetAllocation | DraftAllocationItem)[]) {
    return rows.map((allocation) => {
      const isDone = !isEditingSection && Boolean(allocation.isDone);

      return (
        <TableRow key={allocation.id} className="group">
          <TableCell>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-medium ${isDone ? "text-muted-foreground line-through" : ""}`}>
                {allocation.title}
              </span>
              {allocation.allocationType === "PERCENTAGE" ? (
                <Badge variant="secondary" className="px-1.5 py-0 text-[11px] font-semibold text-secondary-foreground bg-secondary">
                  {allocation.percentageValue}%
                </Badge>
              ) : (
                <Badge variant="outline" className="px-1.5 py-0 text-[11px] font-semibold text-muted-foreground border-border">
                  $
                </Badge>
              )}
            </div>
          </TableCell>
          <TableCell className={`text-right tabular-nums font-semibold ${isDone ? "text-muted-foreground line-through" : ""}`}>
            {formatIDR(allocation.allocatedAmount)}
          </TableCell>
          {!isEditingSection ? (
            <TableCell className="w-10 text-right">
              <div className="flex justify-end items-center">
                <Checkbox
                  checked={isDone}
                  onCheckedChange={(checked) => onToggleIsDone?.(allocation.id, Boolean(checked))}
                  aria-label={`Tandai ${allocation.title} selesai`}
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
                  onClick={() => openEdit(allocation as DraftAllocationItem)}
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-destructive"
                  aria-label="Hapus"
                  onClick={() => handleDeleteDraftItem(allocation as DraftAllocationItem)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </TableCell>
          )}
        </TableRow>
      );
    });
  }

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    title: "",
    group: "TABUNGAN" as GroupType,
    allocationType: "PERCENTAGE" as AllocationType,
    value: "",
  });

  function handleAddDraftSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!addForm.title.trim()) return;
    const parsedVal = Number(addForm.value) || 0;
    const newItem: DraftAllocationItem = {
      id: crypto.randomUUID(),
      title: addForm.title.trim(),
      group: addForm.group,
      allocationType: addForm.allocationType,
      percentageValue: addForm.allocationType === "PERCENTAGE" ? parsedVal : null,
      allocatedAmount: addForm.allocationType === "FIXED" ? parsedVal : 0,
      isDone: false,
    };
    setDraftAllocations((prev) => [...prev, newItem]);
    setAddOpen(false);
    setAddForm({
      title: "",
      group: "TABUNGAN",
      allocationType: "PERCENTAGE",
      value: "",
    });
  }

  return (
    <Card className={isEditingSection ? "ring-2 ring-emerald-500/20 border-emerald-500/30" : ""}>
      <CardHeader className="flex flex-col gap-1.5 p-6 pb-2">
        <div className="flex items-center justify-between gap-4 w-full">
          <CardTitle className="text-base font-bold text-foreground">
            {isEn ? "Fund Allocation" : "Alokasi Dana"}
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
                  <Plus className="size-3.5" /> Tambah Alokasi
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
            ? isEn ? "Active edit mode, add, edit, or delete allocation then save" : "Mode edit aktif. Tambah, ubah, atau hapus alokasi lalu simpan."
            : isEn ? "Split monthly funds into savings and expenses." : "Bagi uang bulanan ke tabungan dan pengeluaran."}
        </p>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="TABUNGAN">
          <TabsList className="mb-4">
            <TabsTrigger value="TABUNGAN">
              <PiggyBank className="size-4" /> {isEn ? "Savings" : "Tabungan"}
            </TabsTrigger>
            <TabsTrigger value="PENGELUARAN">
              <ReceiptText className="size-4" /> {isEn ? "Expenses" : "Pengeluaran"}
            </TabsTrigger>
          </TabsList>
          {(["TABUNGAN", "PENGELUARAN"] as const).map((group) => {
            const rows = group === "TABUNGAN" ? tabungan : pengeluaran;
            return (
              <TabsContent key={group} value={group}>
                <p className="mb-3 text-[11px] text-muted-foreground">
                  {group === "TABUNGAN"
                    ? isEn ? "Set aside before spending." : "Disisihkan sebelum dihabiskan."
                    : isEn ? "Needs for this month, after savings are secured." : "Kebutuhan bulan ini, setelah tabungan diamankan."}
                </p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">{isEn ? "Amount" : "Nominal"}</TableHead>
                      <TableHead className={isEditingSection ? "w-20" : "w-10"} />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {renderRows(rows)}
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-sm text-muted-foreground">
                          Belum ada item {group.toLowerCase()}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TabsContent>
            );
          })}
        </Tabs>
      </CardContent>
      <Dialog open={editingItem !== null} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent className="sm:max-w-md rounded-lg border border-border bg-card p-0 shadow-2xl backdrop-blur-xl overflow-hidden">
          <form onSubmit={handleSaveEditItem} noValidate className="flex flex-col flex-1">
            <DialogHeader className="p-6 pb-2 border-b border-slate-100">
              <DialogTitle className="text-xl font-bold text-foreground">Edit Alokasi Dana</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Ubah alokasi. Perubahan akan disimpan saat Anda menekan Simpan Section.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 p-6 py-4">
              <div className="space-y-2">
                <Label htmlFor="allocation-edit-title">Judul Item</Label>
                <Input
                  id="allocation-edit-title"
                  className="rounded-md border-border"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="allocation-edit-group">Kelompok</Label>
                  <Select
                    value={form.group}
                    onValueChange={(value) =>
                      setForm({ ...form, group: value as GroupType })
                    }
                  >
                    <SelectTrigger id="allocation-edit-group" className="rounded-md border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value={isEn ? "SAVING" : "TABUNGAN"}>Tabungan</SelectItem>
                      <SelectItem value={isEn ? "EXPENSE" : "PENGELUARAN"}>Pengeluaran</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="allocation-edit-type">Tipe</Label>
                  <Select
                    value={form.allocationType}
                    onValueChange={(value) =>
                      setForm({ ...form, allocationType: value as AllocationType })
                    }
                  >
                    <SelectTrigger id="allocation-edit-type" className="rounded-md border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="PERCENTAGE">Persen (%)</SelectItem>
                      <SelectItem value="FIXED">Nominal Tetap ($)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="allocation-edit-value">
                  {form.allocationType === "PERCENTAGE" ? "Persen (%)" : "Nominal (Rp)"}
                </Label>
                <Input
                  id="allocation-edit-value"
                  type={form.allocationType === "PERCENTAGE" ? "number" : "text"}
                  inputMode={form.allocationType === "PERCENTAGE" ? "decimal" : "numeric"}
                  min={0}
                  step="any"
                  className="rounded-md border-border"
                  value={form.allocationType === "PERCENTAGE" ? form.value : formatThousands(form.value)}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      value: form.allocationType === "PERCENTAGE"
                        ? event.target.value
                        : parseThousands(event.target.value),
                    })
                  }
                />
              </div>
            </div>
            <DialogFooter className="p-5 px-6 pb-6 border-t border-border bg-muted/40 rounded-b-lg">
              <Button type="submit" className="rounded-md px-6 py-2.5 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground">
                Perbarui Alokasi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Modal Add Allocation */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md rounded-lg border border-border bg-card p-0 shadow-2xl backdrop-blur-xl overflow-hidden">
          <form id="add-allocation-form" onSubmit={handleAddDraftSubmit} noValidate className="flex flex-col flex-1">
            <DialogHeader className="p-6 pb-2 border-b border-slate-100">
              <DialogTitle className="text-xl font-bold text-foreground">Tambah Alokasi Dana</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Alokasi baru akan otomatis dikalkulasi ke dalam periode bulan ini.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 p-6 py-4">
              <div className="space-y-2">
                <Label>Kelompok Alokasi</Label>
                <Select
                  value={addForm.group}
                  onValueChange={(val) =>
                    setAddForm({ ...addForm, group: val as GroupType })
                  }
                >
                  <SelectTrigger className="rounded-md border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    <SelectItem value="TABUNGAN">Tabungan</SelectItem>
                    <SelectItem value="PENGELUARAN">Pengeluaran</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="allocation-add-title">Judul Item</Label>
                <Input
                  id="allocation-add-title"
                  placeholder="e.g. Tabungan Umroh, Listrik, Internet"
                  className="rounded-md border-border"
                  value={addForm.title}
                  onChange={(e) =>
                    setAddForm({ ...addForm, title: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Tipe Perhitungan</Label>
                <Select
                  value={addForm.allocationType}
                  onValueChange={(val) =>
                    setAddForm({ ...addForm, allocationType: val as AllocationType })
                  }
                >
                  <SelectTrigger className="rounded-md border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg">
                    <SelectItem value="PERCENTAGE">Persentase (%)</SelectItem>
                    <SelectItem value="FIXED">Nominal Tetap ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="allocation-add-value">
                  {addForm.allocationType === "PERCENTAGE" ? "Persentase (%)" : "Nominal (Rp)"}
                </Label>
                <Input
                  id="allocation-add-value"
                  type={addForm.allocationType === "PERCENTAGE" ? "number" : "text"}
                  inputMode={addForm.allocationType === "PERCENTAGE" ? "decimal" : "numeric"}
                  min={0}
                  step="any"
                  placeholder={addForm.allocationType === "PERCENTAGE" ? "10" : "1.500.000"}
                  className="rounded-md border-border"
                  value={addForm.allocationType === "PERCENTAGE" ? addForm.value : formatThousands(addForm.value)}
                  onChange={(e) =>
                    setAddForm({
                      ...addForm,
                      value: addForm.allocationType === "PERCENTAGE"
                        ? e.target.value
                        : parseThousands(e.target.value),
                    })
                  }
                />
              </div>
            </div>
          </form>
          <DialogFooter className="p-5 px-6 pb-6 border-t border-border bg-muted/40 rounded-b-lg">
            <Button type="submit" form="add-allocation-form" className="rounded-md px-6 py-2.5 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground" disabled={submitting}>
              Tambah Alokasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
