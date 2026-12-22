"use client";

import { useState, useEffect, useMemo } from "react";
import {
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  Calculator,
  Check,
  ChevronRight,
  Copy,
  FolderPlus,
  Pencil,
  PiggyBank,
  Plus,
  ReceiptText,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  computeMonthlySnapshot,
  formatIDR,
  formatThousands,
  parseThousands,
} from "@/lib/calculation";
import { useLanguage } from "@/lib/i18n";
import type {
  AllocationType,
  DraftAllocation,
  DraftIncome,
  GroupType,
  IncomeType,
  NewPeriodPayload,
  PeriodSnapshot,
  SimulationScenario,
} from "@/lib/types";

const STORAGE_KEY = "bulananku_simulations_v1";

type Props = {
  latestSnapshot: PeriodSnapshot | null;
  onApplyToNewPeriod: (payload: Partial<NewPeriodPayload>) => void;
};

const newId = () => crypto.randomUUID();

export function SimulationView({
  latestSnapshot,
  onApplyToNewPeriod,
}: Props) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [scenarios, setScenarios] = useState<SimulationScenario[]>([]);
  const [activeScenarioId, setActiveScenarioId] = useState<string>("");
  const [isLoaded, setIsLoaded] = useState(false);

  // Modal dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createMode, setCreateMode] = useState<"latest" | "blank">("latest");
  const [newScenarioName, setNewScenarioName] = useState("");
  const [newScenarioDesc, setNewScenarioDesc] = useState("");

  const [compareMode, setCompareMode] = useState(false);

  // Editing items state within scenario
  const [incomeDialogOpen, setIncomeDialogOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<DraftIncome | null>(null);
  const [incomeForm, setIncomeForm] = useState({
    title: "",
    type: "INCOME" as IncomeType,
    deductionType: "FIXED" as AllocationType,
    value: "",
    targetIncomeId: "ALL",
  });

  const [allocationDialogOpen, setAllocationDialogOpen] = useState(false);
  const [editingAllocation, setEditingAllocation] = useState<DraftAllocation | null>(null);
  const [allocationForm, setAllocationForm] = useState({
    title: "",
    group: "TABUNGAN" as GroupType,
    allocationType: "PERCENTAGE" as AllocationType,
    value: "",
  });

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SimulationScenario[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setScenarios(parsed);
          setActiveScenarioId(parsed[0].id);
          setIsLoaded(true);
          return;
        }
      }
    } catch {
      // ignore JSON parse error
    }

    // Default initial scenario if none exists
    const initial = createInitialScenarioFromSnapshot(latestSnapshot);
    setScenarios([initial]);
    setActiveScenarioId(initial.id);
    setIsLoaded(true);
  }, [latestSnapshot]);

  // Save to localStorage whenever scenarios change
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
    } catch {
      // ignore
    }
  }, [scenarios, isLoaded]);

  function createInitialScenarioFromSnapshot(
    snapshot: PeriodSnapshot | null,
    name = "Simulasi Utama",
    desc = "Skenario berbasis periode terakhir"
  ): SimulationScenario {
    const idMap = new Map<string, string>();
    const draftIncomes: DraftIncome[] = (snapshot?.incomes || []).map((i) => {
      const dId = newId();
      idMap.set(i.id, dId);
      return {
        id: dId,
        title: i.title,
        type: i.type,
        deductionType: i.type === "DEDUCTION" ? i.deductionType : "FIXED",
        value:
          i.type === "DEDUCTION" && i.deductionType === "PERCENTAGE"
            ? String(i.percentageValue ?? 0)
            : String(i.amount),
        targetIncomeId: i.targetIncomeId ?? null,
      };
    });

    // Remap targetIncomeId to draft IDs
    draftIncomes.forEach((i) => {
      if (i.targetIncomeId && idMap.has(i.targetIncomeId)) {
        i.targetIncomeId = idMap.get(i.targetIncomeId)!;
      }
    });

    const draftAllocations: DraftAllocation[] = (snapshot?.allocations || []).map((a) => ({
      id: newId(),
      title: a.title,
      group: a.group,
      allocationType: a.allocationType,
      value:
        a.allocationType === "PERCENTAGE"
          ? String(a.percentageValue ?? 0)
          : String(a.allocatedAmount),
    }));

    return {
      id: newId(),
      name,
      description: desc,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      incomes: draftIncomes,
      allocations: draftAllocations,
    };
  }

  const activeScenario = useMemo(() => {
    return scenarios.find((s) => s.id === activeScenarioId) || scenarios[0];
  }, [scenarios, activeScenarioId]);

  // Real-time calculation engine for the active scenario
  const simSnapshot = useMemo(() => {
    if (!activeScenario) {
      return {
        basisA: 0,
        basisB: 0,
        basisC: 0,
        unallocated: 0,
        incomes: [],
        allocations: [],
      };
    }

    const calculatedIncomes = activeScenario.incomes.map((i) => ({
      id: i.id,
      title: i.title,
      type: i.type,
      amount: i.deductionType === "PERCENTAGE" ? 0 : Number(i.value) || 0,
      deductionType: i.deductionType,
      percentageValue: i.deductionType === "PERCENTAGE" ? Number(i.value) || 0 : null,
      targetIncomeId: i.targetIncomeId,
    }));

    const calculatedAllocations = activeScenario.allocations.map((a) => ({
      id: a.id,
      title: a.title,
      group: a.group,
      allocationType: a.allocationType,
      percentageValue: a.allocationType === "PERCENTAGE" ? Number(a.value) || 0 : null,
      fixedValue: a.allocationType === "FIXED" ? Number(a.value) || 0 : null,
    }));

    return computeMonthlySnapshot(calculatedIncomes, calculatedAllocations);
  }, [activeScenario]);

  // Current real period metrics for comparison
  const realSnapshotMetrics = useMemo(() => {
    if (!latestSnapshot) return null;
    const gross = (latestSnapshot.incomes || [])
      .filter((i) => i.type === "INCOME")
      .reduce((s, i) => s + i.amount, 0);
    const deductions = (latestSnapshot.incomes || [])
      .filter((i) => i.type === "DEDUCTION")
      .reduce((s, i) => s + i.amount, 0);
    const tabungan = (latestSnapshot.allocations || [])
      .filter((a) => a.group === "TABUNGAN")
      .reduce((s, a) => s + a.allocatedAmount, 0);
    const pengeluaran = (latestSnapshot.allocations || [])
      .filter((a) => a.group === "PENGELUARAN")
      .reduce((s, a) => s + a.allocatedAmount, 0);
    const net = latestSnapshot.totalNetIncome;
    const unallocated = net - tabungan - pengeluaran;

    return {
      gross,
      deductions,
      net,
      tabungan,
      pengeluaran,
      unallocated,
    };
  }, [latestSnapshot]);

  // Simulation metrics
  const simMetrics = useMemo(() => {
    const gross = simSnapshot.basisA;
    const deductions = simSnapshot.incomes
      .filter((i) => i.type === "DEDUCTION")
      .reduce((s, i) => s + i.amount, 0);
    const net = simSnapshot.basisB;
    const tabungan = simSnapshot.allocations
      .filter((a) => a.group === "TABUNGAN")
      .reduce((s, a) => s + a.allocatedAmount, 0);
    const pengeluaran = simSnapshot.allocations
      .filter((a) => a.group === "PENGELUARAN")
      .reduce((s, a) => s + a.allocatedAmount, 0);
    const unallocated = simSnapshot.unallocated;

    return {
      gross,
      deductions,
      net,
      tabungan,
      pengeluaran,
      unallocated,
    };
  }, [simSnapshot]);

  // Scenario management actions
  function handleCreateScenario(e: React.FormEvent) {
    e.preventDefault();
    const name = newScenarioName.trim() || `Skenario ${scenarios.length + 1}`;
    let newScenario: SimulationScenario;

    if (createMode === "latest") {
      newScenario = createInitialScenarioFromSnapshot(
        latestSnapshot,
        name,
        newScenarioDesc.trim() || undefined
      );
    } else {
      newScenario = {
        id: newId(),
        name,
        description: newScenarioDesc.trim() || "Skenario baru dari form kosong",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        incomes: [
          {
            id: newId(),
            title: "Gaji Pokok",
            type: "INCOME",
            deductionType: "FIXED",
            value: "10000000",
            targetIncomeId: null,
          },
        ],
        allocations: [
          {
            id: newId(),
            title: "Tabungan Masa Depan",
            group: "TABUNGAN",
            allocationType: "PERCENTAGE",
            value: "20",
          },
          {
            id: newId(),
            title: "Kebutuhan Pokok",
            group: "PENGELUARAN",
            allocationType: "PERCENTAGE",
            value: "50",
          },
        ],
      };
    }

    setScenarios((prev) => [...prev, newScenario]);
    setActiveScenarioId(newScenario.id);
    setCreateDialogOpen(false);
    setNewScenarioName("");
    setNewScenarioDesc("");
  }

  function handleDuplicateScenario(scenario: SimulationScenario) {
    const duplicated: SimulationScenario = {
      ...scenario,
      id: newId(),
      name: `${scenario.name} (Salinan)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      incomes: scenario.incomes.map((i) => ({ ...i, id: newId() })),
      allocations: scenario.allocations.map((a) => ({ ...a, id: newId() })),
    };
    setScenarios((prev) => [...prev, duplicated]);
    setActiveScenarioId(duplicated.id);
  }

  function handleDeleteScenario(id: string) {
    if (scenarios.length <= 1) {
      window.alert("Minimal harus ada 1 skenario simulasi.");
      return;
    }
    if (window.confirm("Hapus skenario simulasi ini?")) {
      const remaining = scenarios.filter((s) => s.id !== id);
      setScenarios(remaining);
      if (activeScenarioId === id) {
        setActiveScenarioId(remaining[0].id);
      }
    }
  }

  function updateActiveScenario(
    updater: (current: SimulationScenario) => SimulationScenario
  ) {
    setScenarios((prev) =>
      prev.map((s) => (s.id === activeScenario.id ? updater(s) : s))
    );
  }

  // Income / Deduction CRUD inside scenario
  function openAddIncome() {
    setEditingIncome(null);
    setIncomeForm({
      title: "",
      type: "INCOME",
      deductionType: "FIXED",
      value: "",
      targetIncomeId: "ALL",
    });
    setIncomeDialogOpen(true);
  }

  function openEditIncome(item: DraftIncome) {
    setEditingIncome(item);
    setIncomeForm({
      title: item.title,
      type: item.type,
      deductionType: item.deductionType,
      value: item.value,
      targetIncomeId: item.targetIncomeId || "ALL",
    });
    setIncomeDialogOpen(true);
  }

  function handleSaveIncome(e: React.FormEvent) {
    e.preventDefault();
    if (!incomeForm.title.trim()) return;

    updateActiveScenario((current) => {
      if (editingIncome) {
        return {
          ...current,
          updatedAt: new Date().toISOString(),
          incomes: current.incomes.map((i) =>
            i.id === editingIncome.id
              ? {
                  ...i,
                  title: incomeForm.title.trim(),
                  type: incomeForm.type,
                  deductionType: incomeForm.deductionType,
                  value: incomeForm.value || "0",
                  targetIncomeId:
                    incomeForm.type === "DEDUCTION" &&
                    incomeForm.targetIncomeId !== "ALL"
                      ? incomeForm.targetIncomeId
                      : null,
                }
              : i
          ),
        };
      } else {
        const newItem: DraftIncome = {
          id: newId(),
          title: incomeForm.title.trim(),
          type: incomeForm.type,
          deductionType: incomeForm.deductionType,
          value: incomeForm.value || "0",
          targetIncomeId:
            incomeForm.type === "DEDUCTION" &&
            incomeForm.targetIncomeId !== "ALL"
              ? incomeForm.targetIncomeId
              : null,
        };
        return {
          ...current,
          updatedAt: new Date().toISOString(),
          incomes: [...current.incomes, newItem],
        };
      }
    });

    setIncomeDialogOpen(false);
  }

  function handleDeleteIncome(id: string) {
    updateActiveScenario((current) => ({
      ...current,
      updatedAt: new Date().toISOString(),
      incomes: current.incomes.filter((i) => i.id !== id),
    }));
  }

  // Allocation CRUD inside scenario
  function openAddAllocation() {
    setEditingAllocation(null);
    setAllocationForm({
      title: "",
      group: "TABUNGAN",
      allocationType: "PERCENTAGE",
      value: "",
    });
    setAllocationDialogOpen(true);
  }

  function openEditAllocation(alloc: DraftAllocation) {
    setEditingAllocation(alloc);
    setAllocationForm({
      title: alloc.title,
      group: alloc.group,
      allocationType: alloc.allocationType,
      value: alloc.value,
    });
    setAllocationDialogOpen(true);
  }

  function handleSaveAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!allocationForm.title.trim()) return;

    updateActiveScenario((current) => {
      if (editingAllocation) {
        return {
          ...current,
          updatedAt: new Date().toISOString(),
          allocations: current.allocations.map((a) =>
            a.id === editingAllocation.id
              ? {
                  ...a,
                  title: allocationForm.title.trim(),
                  group: allocationForm.group,
                  allocationType: allocationForm.allocationType,
                  value: allocationForm.value || "0",
                }
              : a
          ),
        };
      } else {
        const newAlloc: DraftAllocation = {
          id: newId(),
          title: allocationForm.title.trim(),
          group: allocationForm.group,
          allocationType: allocationForm.allocationType,
          value: allocationForm.value || "0",
        };
        return {
          ...current,
          updatedAt: new Date().toISOString(),
          allocations: [...current.allocations, newAlloc],
        };
      }
    });

    setAllocationDialogOpen(false);
  }

  function handleDeleteAllocation(id: string) {
    updateActiveScenario((current) => ({
      ...current,
      updatedAt: new Date().toISOString(),
      allocations: current.allocations.filter((a) => a.id !== id),
    }));
  }

  // Export to new period
  function handleExportToNewPeriod() {
    if (!activeScenario) return;

    const payloadIncomes = activeScenario.incomes.map((i) => ({
      title: i.title,
      amount: i.deductionType === "PERCENTAGE" ? 0 : Number(i.value) || 0,
      type: i.type,
      deductionType: i.deductionType,
      percentageValue:
        i.deductionType === "PERCENTAGE" ? Number(i.value) || 0 : null,
      targetIncomeId: i.targetIncomeId,
    }));

    const payloadAllocations = activeScenario.allocations.map((a) => ({
      title: a.title,
      group: a.group,
      allocationType: a.allocationType,
      percentageValue:
        a.allocationType === "PERCENTAGE" ? Number(a.value) || 0 : null,
      fixedValue: a.allocationType === "FIXED" ? Number(a.value) || 0 : null,
    }));

    onApplyToNewPeriod({
      incomes: payloadIncomes,
      allocationSettings: payloadAllocations,
    });
  }

  function renderDelta(valSim: number, valReal: number, isPositiveGood = true) {
    const diff = valSim - valReal;
    if (Math.abs(diff) < 1) {
      return <span className="text-muted-foreground text-xs">Sama</span>;
    }
    const isUp = diff > 0;
    const isGood = isPositiveGood ? isUp : !isUp;
    const pct = valReal > 0 ? ((diff / valReal) * 100).toFixed(1) : null;

    return (
      <div
        className={`flex items-center gap-1 text-xs font-semibold ${
          isGood ? "text-primary" : "text-destructive"
        }`}
      >
        {isUp ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
        <span>
          {isUp ? "+" : ""}
          {formatIDR(diff)}
          {pct ? ` (${isUp ? "+" : ""}${pct}%)` : ""}
        </span>
      </div>
    );
  }

  if (!activeScenario) return null;

  return (
    <div className="space-y-6">
      {/* ── SCENARIO ACTION & SELECTOR BAR ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-card rounded-lg p-4 sm:px-6 border border-border">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-medium px-2.5 py-0.5 rounded-sm">
            {activeScenario.name}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {activeScenario.description || "Skenario Simulasi"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCompareMode(!compareMode)}
            className={`rounded-md gap-1.5 text-xs font-semibold border-border ${
              compareMode ? "bg-accent text-foreground border-primary/40" : ""
            }`}
          >
            <Sparkles className="size-3.5" />
            {compareMode ? (isEn ? "Close Comparison" : "Tutup Perbandingan") : (isEn ? "Compare w/ Real" : "Bandingkan dgn Riil")}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setCreateDialogOpen(true)}
            className="rounded-md gap-1.5 text-xs font-semibold border-border"
          >
            <Plus className="size-3.5" /> {isEn ? "New Scenario" : "Skenario Baru"}
          </Button>

          <Button
            size="sm"
            onClick={handleExportToNewPeriod}
            className="rounded-md gap-1.5 text-xs font-medium bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <ArrowRight className="size-3.5" /> {isEn ? "Apply to New Month" : "Jadikan Bulan Baru"}
          </Button>
        </div>
      </div>

      {/* ── SCENARIO TABS BAR ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {scenarios.map((s) => {
          const isActive = s.id === activeScenario.id;
          return (
            <div
              key={s.id}
              onClick={() => setActiveScenarioId(s.id)}
              className={`group flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer select-none whitespace-nowrap ${
                isActive
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              <span>{s.name}</span>
              {scenarios.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteScenario(s.id);
                  }}
                  className={`size-4 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity ${
                    isActive ? "hover:bg-primary-foreground/20 text-primary-foreground" : "hover:bg-muted text-muted-foreground"
                  }`}
                  title={isEn ? "Delete scenario" : "Hapus skenario"}
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ── SIDE-BY-SIDE COMPARISON BANNER ── */}
      {compareMode && realSnapshotMetrics && (
        <Card className="rounded-lg border-border bg-card overflow-hidden">
          <CardHeader className="p-5 pb-3 border-b border-violet-100/80">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                <CardTitle className="text-sm font-bold text-foreground">
                  Perbandingan: Periode Aktif vs {activeScenario.name}
                </CardTitle>
              </div>
              <span className="text-[11px] text-muted-foreground">
                Delta selisih terhadap data bulan riil
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="rounded-lg bg-card border border-border p-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase">Pemasukan Kotor</p>
                <p className="text-sm font-bold text-foreground mt-1 tabular-nums">
                  {formatIDR(simMetrics.gross)}
                </p>
                <div className="mt-1">
                  {renderDelta(simMetrics.gross, realSnapshotMetrics.gross, true)}
                </div>
              </div>

              <div className="rounded-lg bg-card border border-border p-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase">Total Potongan</p>
                <p className="text-sm font-bold text-destructive mt-1 tabular-nums">
                  {formatIDR(simMetrics.deductions)}
                </p>
                <div className="mt-1">
                  {renderDelta(simMetrics.deductions, realSnapshotMetrics.deductions, false)}
                </div>
              </div>

              <div className="rounded-lg bg-card border border-border p-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase">Pemasukan Bersih</p>
                <p className="text-sm font-bold text-foreground mt-1 tabular-nums">
                  {formatIDR(simMetrics.net)}
                </p>
                <div className="mt-1">
                  {renderDelta(simMetrics.net, realSnapshotMetrics.net, true)}
                </div>
              </div>

              <div className="rounded-lg bg-card border border-border p-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase">Tabungan</p>
                <p className="text-sm font-bold text-primary mt-1 tabular-nums">
                  {formatIDR(simMetrics.tabungan)}
                </p>
                <div className="mt-1">
                  {renderDelta(simMetrics.tabungan, realSnapshotMetrics.tabungan, true)}
                </div>
              </div>

              <div className="rounded-lg bg-card border border-border p-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase">Pengeluaran</p>
                <p className="text-sm font-bold text-foreground mt-1 tabular-nums">
                  {formatIDR(simMetrics.pengeluaran)}
                </p>
                <div className="mt-1">
                  {renderDelta(simMetrics.pengeluaran, realSnapshotMetrics.pengeluaran, false)}
                </div>
              </div>

              <div className="rounded-lg bg-card border border-border p-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase">Free Cash</p>
                <p className="text-sm font-bold text-foreground mt-1 tabular-nums">
                  {formatIDR(simMetrics.unallocated)}
                </p>
                <div className="mt-1">
                  {renderDelta(simMetrics.unallocated, realSnapshotMetrics.unallocated, true)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── METRIC STATS CARDS GRID ── */}
      <div className="space-y-3">
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
          <StatCard
            label={isEn ? "Total Income" : "Total Pemasukan"}
            tag={isEn ? "Gross" : "Kotor"}
            value={formatIDR(simMetrics.gross)}
            sublabel={isEn ? "Base A" : "Basis A"}
          />
          <StatCard
            label={isEn ? "Deductions" : "Potongan"}
            tag="Deduction"
            value={formatIDR(simMetrics.deductions)}
            sublabel={isEn ? "Deducted Upfront" : "Dipotong Awal"}
          />
          <StatCard
            label={isEn ? "Net Income" : "Pemasukan Bersih"}
            tag="Net"
            tone="primary"
            value={formatIDR(simMetrics.net)}
            sublabel={isEn ? "Base B" : "Basis B"}
          />
        </div>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
          <StatCard
            label={isEn ? "Savings" : "Tabungan"}
            tag={isEn ? "Allocation" : "Alokasi"}
            value={formatIDR(simMetrics.tabungan)}
            sublabel={isEn ? "Secured" : "Diamankan"}
          />
          <StatCard
            label={isEn ? "Expenses" : "Pengeluaran"}
            tag={isEn ? "Routine" : "Rutin"}
            value={formatIDR(simMetrics.pengeluaran)}
            sublabel={isEn ? "Operational Budget" : "Budget Operasional"}
          />
          <StatCard
            label="Free Cash"
            tag="Free Cash"
            value={formatIDR(simMetrics.unallocated)}
            sublabel={isEn ? "Unallocated" : "Sisa Belum Teralokasi"}
          />
        </div>
      </div>

      {/* ── SIMULATION DATA EDITORS ── */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Section 1: Incomes & Deductions */}
        <Card className="rounded-lg border border-border bg-card">
          <CardHeader className="flex flex-col gap-1.5 p-6 pb-2">
            <div className="flex items-center justify-between gap-4 w-full">
              <div className="flex items-center gap-2">
                <Wallet className="size-4 text-primary" />
                <CardTitle className="text-base font-bold text-foreground">
                  {isEn ? "Income & Deductions" : "Pemasukan & Potongan"}
                </CardTitle>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={openAddIncome}
                className="h-8 rounded-md gap-1 text-xs border-border"
              >
                <Plus className="size-3.5" /> {isEn ? "Add" : "Tambah"}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {isEn ? "Gross income & direct deductions calculation." : "Kalkulasi pemasukan kotor & potongan langsung."}
            </p>
          </CardHeader>
          <CardContent className="p-6 pt-3 space-y-4">
            {/* Table Incomes */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {isEn ? "Income" : "Pemasukan"}
              </p>
              <Table>
                <TableBody>
                  {simSnapshot.incomes
                    .filter((i) => i.type === "INCOME")
                    .map((item) => (
                      <TableRow key={item.id} className="group hover:bg-muted/50">
                        <TableCell className="w-8">
                          <ArrowDownCircle className="size-4 text-primary" />
                        </TableCell>
                        <TableCell className="font-medium text-foreground text-xs">
                          {item.title}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-bold text-xs text-foreground">
                          {formatIDR(item.amount)}
                        </TableCell>
                        <TableCell className="w-16 text-right">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6"
                              onClick={() => {
                                const orig = activeScenario.incomes.find(
                                  (x) => x.id === item.id
                                );
                                if (orig) openEditIncome(orig);
                              }}
                            >
                              <Pencil className="size-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6 text-muted-foreground hover:text-destructive"
                              onClick={() => item.id && handleDeleteIncome(item.id)}
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  {simSnapshot.incomes.filter((i) => i.type === "INCOME").length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-3">
                        Belum ada pemasukan
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Table Deductions */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {isEn ? "Deductions" : "Potongan"}
              </p>
              <Table>
                <TableBody>
                  {simSnapshot.incomes
                    .filter((i) => i.type === "DEDUCTION")
                    .map((item) => {
                      const orig = activeScenario.incomes.find((x) => x.id === item.id);
                      return (
                        <TableRow key={item.id} className="group hover:bg-muted/50">
                          <TableCell className="w-8">
                            <ArrowUpCircle className="size-4 text-destructive" />
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-foreground">{item.title}</span>
                              {orig?.deductionType === "PERCENTAGE" && (
                                <Badge variant="secondary" className="px-1 py-0 text-[10px] text-secondary-foreground bg-secondary">
                                  {orig.value}%
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-bold text-xs text-foreground">
                            {formatIDR(item.amount)}
                          </TableCell>
                          <TableCell className="w-16 text-right">
                            <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-6"
                                onClick={() => orig && openEditIncome(orig)}
                              >
                                <Pencil className="size-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-6 text-muted-foreground hover:text-destructive"
                                onClick={() => item.id && handleDeleteIncome(item.id)}
                              >
                                <Trash2 className="size-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  {simSnapshot.incomes.filter((i) => i.type === "DEDUCTION").length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-3">
                        {isEn ? "No deductions" : "Tidak ada potongan"}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Tabungan & Pengeluaran */}
        <Card className="rounded-lg border border-border bg-card">
          <CardHeader className="flex flex-col gap-1.5 p-6 pb-2">
            <div className="flex items-center justify-between gap-4 w-full">
              <div className="flex items-center gap-2">
                <PiggyBank className="size-4 text-primary" />
                <CardTitle className="text-base font-bold text-foreground">
                  {isEn ? "Fund Allocation" : "Alokasi Dana"}
                </CardTitle>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={openAddAllocation}
                className="h-8 rounded-md gap-1 text-xs border-border"
              >
                <Plus className="size-3.5" /> {isEn ? "Add" : "Tambah"}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {isEn ? "Distribute funds into savings & expense buckets." : "Distribusi uang ke pos tabungan & pengeluaran."}
            </p>
          </CardHeader>
          <CardContent className="p-6 pt-3">
            <Tabs defaultValue="TABUNGAN">
              <TabsList className="mb-4">
                <TabsTrigger value="TABUNGAN" className="text-xs">
                  <PiggyBank className="size-3.5 mr-1" /> {isEn ? "Savings" : "Tabungan"}
                </TabsTrigger>
                <TabsTrigger value="PENGELUARAN" className="text-xs">
                  <ReceiptText className="size-3.5 mr-1" /> {isEn ? "Expenses" : "Pengeluaran"}
                </TabsTrigger>
              </TabsList>

              {(["TABUNGAN", "PENGELUARAN"] as const).map((group) => {
                const groupItems = simSnapshot.allocations.filter(
                  (a) => a.group === group
                );

                return (
                  <TabsContent key={group} value={group}>
                    <Table>
                      <TableBody>
                        {groupItems.map((item) => {
                          const orig = activeScenario.allocations.find(
                            (x) => x.id === item.id
                          );
                          return (
                            <TableRow key={item.id} className="group hover:bg-muted/50">
                              <TableCell className="text-xs">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium text-foreground">
                                    {item.title}
                                  </span>
                                  {orig?.allocationType === "PERCENTAGE" ? (
                                    <Badge variant="secondary" className="px-1 py-0 text-[10px] text-secondary-foreground bg-secondary">
                                      {orig.value}%
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="px-1 py-0 text-[10px] text-muted-foreground border-border">
                                      $
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-right tabular-nums font-bold text-xs text-foreground">
                                {formatIDR(item.allocatedAmount)}
                              </TableCell>
                              <TableCell className="w-16 text-right">
                                <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-6"
                                    onClick={() => orig && openEditAllocation(orig)}
                                  >
                                    <Pencil className="size-3" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-6 text-muted-foreground hover:text-destructive"
                                    onClick={() => item.id && handleDeleteAllocation(item.id)}
                                  >
                                    <Trash2 className="size-3" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                        {groupItems.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-4">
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
        </Card>
      </div>

      {/* ── MODAL: CREATE SCENARIO ── */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-lg">
          <form onSubmit={handleCreateScenario}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-foreground">
                {isEn ? "Create New Simulation Scenario" : "Buat Skenario Simulasi Baru"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {isEn ? "Choose an initial source for your simulation scenario." : "Pilih sumber awal untuk mengisi skenario simulasi Anda."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{isEn ? "Scenario Name" : "Nama Skenario"}</Label>
                <Input
                  placeholder="e.g. Skenario Gaji Baru, Hemat 20%, dll."
                  value={newScenarioName}
                  onChange={(e) => setNewScenarioName(e.target.value)}
                  className="rounded-md border-border"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>{isEn ? "Description / Notes (Optional)" : "Deskripsi / Catatan (Opsional)"}</Label>
                <Input
                  placeholder="e.g. Proyeksi setelah promosi jabatan"
                  value={newScenarioDesc}
                  onChange={(e) => setNewScenarioDesc(e.target.value)}
                  className="rounded-md border-border"
                />
              </div>

              <div className="space-y-2">
                <Label>{isEn ? "Initial Data Source" : "Sumber Awal Data"}</Label>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => setCreateMode("latest")}
                    className={`rounded-lg p-3.5 border cursor-pointer transition-all ${
                      createMode === "latest"
                        ? "border-primary bg-accent text-foreground ring-1 ring-primary"
                        : "border-border bg-card hover:bg-muted/50 text-foreground"
                    }`}
                  >
                    <Copy className="size-4 text-primary mb-1" />
                    <p className="text-xs font-bold">{isEn ? "Copy Latest Period" : "Salin Periode Terakhir"}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {isEn ? "Uses the current active month's composition." : "Memakai komposisi bulan aktif saat ini."}
                    </p>
                  </div>

                  <div
                    onClick={() => setCreateMode("blank")}
                    className={`rounded-lg p-3.5 border cursor-pointer transition-all ${
                      createMode === "blank"
                        ? "border-primary bg-accent text-foreground ring-1 ring-primary"
                        : "border-border bg-card hover:bg-muted/50 text-foreground"
                    }`}
                  >
                    <FolderPlus className="size-4 text-primary mb-1" />
                    <p className="text-xs font-bold">{isEn ? "Blank Form" : "Form Kosong"}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {isEn ? "Start from scratch with a basic template." : "Mulai dari nol dengan template dasar."}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="submit" className="rounded-md bg-primary hover:bg-primary/90 text-primary-foreground">
                {isEn ? "Create Scenario" : "Buat Skenario"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: ADD / EDIT INCOME ── */}
      <Dialog open={incomeDialogOpen} onOpenChange={setIncomeDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-lg">
          <form onSubmit={handleSaveIncome}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-foreground">
                {editingIncome ? "Edit Item Pemasukan / Potongan" : "Tambah Item Pemasukan / Potongan"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Judul Item</Label>
                <Input
                  value={incomeForm.title}
                  onChange={(e) => setIncomeForm({ ...incomeForm, title: e.target.value })}
                  placeholder="e.g. Gaji Pokok, BPJS, Pajak"
                  className="rounded-md border-border"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Jenis</Label>
                  <Select
                    value={incomeForm.type}
                    onValueChange={(val) =>
                      setIncomeForm({ ...incomeForm, type: val as IncomeType })
                    }
                  >
                    <SelectTrigger className="rounded-md border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="INCOME">Pemasukan (+)</SelectItem>
                      <SelectItem value="DEDUCTION">Potongan (-)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {incomeForm.type === "DEDUCTION" && (
                  <div className="space-y-2">
                    <Label>Tipe Potongan</Label>
                    <Select
                      value={incomeForm.deductionType}
                      onValueChange={(val) =>
                        setIncomeForm({
                          ...incomeForm,
                          deductionType: val as AllocationType,
                        })
                      }
                    >
                      <SelectTrigger className="rounded-md border-border">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="FIXED">Nominal Tetap ($)</SelectItem>
                        <SelectItem value="PERCENTAGE">Persentase (%)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  {incomeForm.type === "DEDUCTION" && incomeForm.deductionType === "PERCENTAGE"
                    ? "Persentase (%)"
                    : "Nominal (Rp)"}
                </Label>
                <Input
                  type={
                    incomeForm.type === "DEDUCTION" && incomeForm.deductionType === "PERCENTAGE"
                      ? "number"
                      : "text"
                  }
                  inputMode={
                    incomeForm.type === "DEDUCTION" && incomeForm.deductionType === "PERCENTAGE"
                      ? "decimal"
                      : "numeric"
                  }
                  value={
                    incomeForm.type === "DEDUCTION" && incomeForm.deductionType === "PERCENTAGE"
                      ? incomeForm.value
                      : formatThousands(incomeForm.value)
                  }
                  onChange={(e) =>
                    setIncomeForm({
                      ...incomeForm,
                      value:
                        incomeForm.type === "DEDUCTION" && incomeForm.deductionType === "PERCENTAGE"
                          ? e.target.value
                          : parseThousands(e.target.value),
                    })
                  }
                  placeholder={
                    incomeForm.type === "DEDUCTION" && incomeForm.deductionType === "PERCENTAGE"
                      ? "5"
                      : "5.000.000"
                  }
                  className="rounded-md border-border"
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="submit" className="rounded-md bg-primary hover:bg-primary/90 text-primary-foreground">
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: ADD / EDIT ALLOCATION ── */}
      <Dialog open={allocationDialogOpen} onOpenChange={setAllocationDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-lg">
          <form onSubmit={handleSaveAllocation}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-foreground">
                {editingAllocation ? "Edit Alokasi Dana" : "Tambah Alokasi Dana"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Judul Alokasi</Label>
                <Input
                  value={allocationForm.title}
                  onChange={(e) =>
                    setAllocationForm({ ...allocationForm, title: e.target.value })
                  }
                  placeholder="e.g. Tabungan Dana Darurat, Listrik, Hiburan"
                  className="rounded-md border-border"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Kelompok</Label>
                  <Select
                    value={allocationForm.group}
                    onValueChange={(val) =>
                      setAllocationForm({ ...allocationForm, group: val as GroupType })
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
                  <Label>Tipe</Label>
                  <Select
                    value={allocationForm.allocationType}
                    onValueChange={(val) =>
                      setAllocationForm({
                        ...allocationForm,
                        allocationType: val as AllocationType,
                      })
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
              </div>

              <div className="space-y-2">
                <Label>
                  {allocationForm.allocationType === "PERCENTAGE"
                    ? "Persentase (%)"
                    : "Nominal (Rp)"}
                </Label>
                <Input
                  type={allocationForm.allocationType === "PERCENTAGE" ? "number" : "text"}
                  inputMode={allocationForm.allocationType === "PERCENTAGE" ? "decimal" : "numeric"}
                  value={
                    allocationForm.allocationType === "PERCENTAGE"
                      ? allocationForm.value
                      : formatThousands(allocationForm.value)
                  }
                  onChange={(e) =>
                    setAllocationForm({
                      ...allocationForm,
                      value:
                        allocationForm.allocationType === "PERCENTAGE"
                          ? e.target.value
                          : parseThousands(e.target.value),
                    })
                  }
                  placeholder={
                    allocationForm.allocationType === "PERCENTAGE" ? "10" : "1.000.000"
                  }
                  className="rounded-md border-border"
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="submit" className="rounded-md bg-primary hover:bg-primary/90 text-primary-foreground">
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
