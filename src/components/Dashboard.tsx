"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { AllocationTable } from "@/components/AllocationTable";
import { IncomeSection } from "@/components/IncomeSection";
import { LoanTracker } from "@/components/LoanTracker";
import { LoanHighlightCard } from "@/components/LoanHighlightCard";
import { MonthSelector } from "@/components/MonthSelector";
import { NewPeriodDialog } from "@/components/NewPeriodDialog";
import { TodoChecklist } from "@/components/TodoChecklist";
import { TodoTemplateManager } from "@/components/TodoTemplateManager";
import { formatIDR, formatMonthYear } from "@/lib/calculation";
import { demoStorage, isDemoMode, resetDemoStore } from "@/lib/storage";
import { useFeedback } from "@/components/ui/feedback";
import type { NewPeriodPayload, PeriodSnapshot, PeriodSummary } from "@/lib/types";
import type { InternalLoan, TodoTemplate } from "@/lib/types";

import { Coffee, MessageSquare } from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
import { ContactDeveloperDialog } from "@/components/ContactDeveloperDialog";
import { InstallGuideView } from "@/components/InstallGuideView";
import { LanguageToggle } from "@/components/LanguageToggle";
import { SettingsView } from "@/components/SettingsView";
import { SimulationView } from "@/components/SimulationView";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useLanguage } from "@/lib/i18n";

export function Dashboard() {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"dashboard" | "kasbon" | "simulation" | "settings" | "install">("dashboard");
  const [isDemoHost, setIsDemoHost] = useState(false);

  useEffect(() => {
    const host = window.location.hostname;
    setIsDemoHost(
      host === "bulananku.pertamaks.workers.dev" ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  }, []);
  const [periods, setPeriods] = useState<PeriodSummary[]>([]);
  const [currentMonthYear, setCurrentMonthYear] = useState(
    searchParams.get("month") ?? "",
  );
  const [snapshot, setSnapshot] = useState<PeriodSnapshot | null>(null);
  const [prefill, setPrefill] = useState<PeriodSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newPeriodOpen, setNewPeriodOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [templates, setTemplates] = useState<TodoTemplate[]>([]);
  const [loans, setLoans] = useState<InternalLoan[]>([]);

  // Fall back to the latest period when the URL has no ?month= param.
  const activeMonthYear = currentMonthYear || periods[0]?.monthYear || "";

  // Guards against out-of-order responses when switching months quickly.
  const activeRequest = useRef("");

  const loadSnapshot = useCallback((monthYear: string) => {
    activeRequest.current = monthYear;
    if (isDemoMode) {
      demoStorage
        .getSnapshot(monthYear)
        .then((data) => {
          if (activeRequest.current !== monthYear) return;
          if (!data) throw new Error("Periode tidak ditemukan");
          setSnapshot(data);
          setError(null);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (activeRequest.current !== monthYear) return;
          setError(err instanceof Error ? err.message : "Gagal memuat periode");
          setLoading(false);
        });
      return;
    }
    fetch(`/api/periods/${monthYear}`, { cache: "no-store" })
      .then((response) =>
        response.json().then((data) => ({ response, data })),
      )
      .then(({ response, data }) => {
        if (activeRequest.current !== monthYear) return; // stale response
        if (!response.ok) {
          throw new Error(
            (data as { error?: string }).error ?? "Gagal memuat periode",
          );
        }
        setSnapshot(data as PeriodSnapshot);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (activeRequest.current !== monthYear) return; // stale response
        setError(
          err instanceof Error ? err.message : "Gagal memuat periode",
        );
        setLoading(false);
      });
  }, []);

  const loadTemplates = useCallback(() => {
    if (isDemoMode) {
      demoStorage.getTodoTemplates().then(setTemplates).catch(() => { });
      return;
    }
    fetch("/api/todo-template", { cache: "no-store" })
      .then((response) => response.json() as Promise<TodoTemplate[]>)
      .then((data) => setTemplates(data))
      .catch(() => { });
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    if (isDemoMode) {
      demoStorage
        .getPeriods()
        .then((data) => {
          setPeriods(data);
          if (data.length === 0) setLoading(false);
        })
        .catch(() => setError("Gagal memuat daftar periode"));
      return;
    }
    fetch("/api/periods", { cache: "no-store" })
      .then((response) => response.json() as Promise<PeriodSummary[]>)
      .then((data) => {
        setPeriods(data);
        if (data.length === 0) setLoading(false); // no period to load
      })
      .catch(() => setError("Gagal memuat daftar periode"));
  }, []);

  const loadLoans = useCallback(() => {
    if (isDemoMode) {
      demoStorage.getLoans().then(setLoans).catch(() => setError("Gagal memuat daftar kasbon"));
      return;
    }
    fetch("/api/loans", { cache: "no-store" })
      .then((response) => response.json() as Promise<InternalLoan[]>)
      .then((data) => setLoans(data))
      .catch(() => setError("Gagal memuat daftar kasbon"));
  }, []);

  useEffect(() => {
    loadLoans();
  }, [loadLoans]);

  useEffect(() => {
    if (activeMonthYear) loadSnapshot(activeMonthYear);
  }, [activeMonthYear, loadSnapshot]);

  function selectMonth(monthYear: string) {
    if (monthYear !== activeMonthYear) setLoading(true);
    setCurrentMonthYear(monthYear);
    const params = new URLSearchParams(searchParams.toString());
    params.set("month", monthYear);
    window.history.replaceState(null, "", `?${params.toString()}`);
  }

  async function openNewPeriod() {
    // Prefill from the latest period, not necessarily the one being viewed.
    const latest = periods[0];
    if (latest && latest.monthYear !== activeMonthYear) {
      if (isDemoMode) {
        const snap = await demoStorage.getSnapshot(latest.monthYear);
        if (snap) setPrefill(snap);
      } else {
        const response = await fetch(`/api/periods/${latest.monthYear}`, {
          cache: "no-store",
        });
        if (response.ok) setPrefill(await response.json());
      }
    } else {
      setPrefill(snapshot);
    }
    setNewPeriodOpen(true);
  }

  async function openTemplateManager() {
    loadTemplates();
    setTemplateOpen(true);
  }

  async function addTemplate(taskName: string) {
    if (isDemoMode) {
      const created = await demoStorage.addTodoTemplate(taskName);
      setTemplates((prev) => [...prev, created]);
      return;
    }
    const response = await fetch("/api/todo-template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskName }),
    });
    const data = (await response.json()) as TodoTemplate | { error?: string };
    if (!response.ok) {
      throw new Error(
        "error" in data && data.error ? data.error : "Gagal menambah template",
      );
    }
    setTemplates((prev) => [...prev, data as TodoTemplate]);
  }

  async function renameTemplate(id: string, taskName: string) {
    if (isDemoMode) {
      await demoStorage.editTodoTemplate(id, taskName);
      setTemplates((prev) =>
        prev.map((t) => (t.id === id ? { ...t, taskName } : t)),
      );
      return;
    }
    const response = await fetch(`/api/todo-template/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskName }),
    });
    const data = (await response.json()) as TodoTemplate | { error?: string };
    if (!response.ok) {
      throw new Error(
        "error" in data && data.error ? data.error : "Gagal menyimpan",
      );
    }
    const updated = data as TodoTemplate;
    setTemplates((prev) =>
      prev.map((t) => (t.id === id ? updated : t)),
    );
  }

  async function toggleTemplateActive(id: string, isActive: boolean) {
    if (isDemoMode) {
      await demoStorage.toggleTodoTemplate(id, isActive);
      setTemplates((prev) =>
        prev.map((t) => (t.id === id ? { ...t, isActive } : t)),
      );
      return;
    }
    const response = await fetch(`/api/todo-template/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    if (!response.ok) throw new Error("Gagal menyimpan");
    setTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isActive } : t)),
    );
  }

  async function deleteTemplate(id: string) {
    if (isDemoMode) {
      await demoStorage.deleteTodoTemplate(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      return;
    }
    const response = await fetch(`/api/todo-template/${id}`, {
      method: "DELETE",
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) throw new Error(data.error ?? "Gagal menghapus");
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }

  async function toggleTodo(id: string) {
    if (isDemoMode) {
      const current = snapshot?.todos.find((t) => t.id === id)?.isDone ?? false;
      await demoStorage.toggleTodo(id, !current);
      if (activeMonthYear) loadSnapshot(activeMonthYear);
      return;
    }
    await fetch("/api/todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE", payload: { id } }),
    });
    if (activeMonthYear) loadSnapshot(activeMonthYear);
  }

  async function toggleIncomeIsDone(id: string, isDone: boolean) {
    await mutate(`/api/incomes/${id}`, "PATCH", { isDone });
  }

  async function toggleAllocationIsDone(id: string, isDone: boolean) {
    await mutate(`/api/allocations/${id}`, "PATCH", { isDone });
  }

  async function addLoan(payload: {
    sourceName: string;
    itemName: string;
    totalAmount: number;
    termMonths: number;
    monthlyInstallment: number;
  }) {
    if (isDemoMode) {
      await demoStorage.addLoan(payload);
      loadLoans();
      return;
    }
    const response = await fetch("/api/loans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      throw new Error(data.error ?? "Gagal menyimpan kasbon");
    }
    loadLoans();
  }

  async function payInstallment(id: string, options?: { amount?: number; note?: string }) {
    if (isDemoMode) {
      await demoStorage.payLoan(id, {
        ...options,
        periodMonthYear: activeMonthYear || undefined,
      });
      loadLoans();
      if (activeMonthYear) loadSnapshot(activeMonthYear);
      return;
    }
    await fetch(`/api/loans/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "pay",
        amount: options?.amount,
        note: options?.note,
        periodMonthYear: activeMonthYear || undefined,
      }),
    });
    loadLoans();
  }

  /** PUT/PATCH/DELETE/POST helper: surface API errors, then reload the period. */
  async function mutate(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown) {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      throw new Error(data.error ?? "Gagal menyimpan perubahan");
    }
    if (activeMonthYear) loadSnapshot(activeMonthYear);
  }

  async function saveIncomesBatch(incomes: any[]) {
    if (!activeMonthYear) return;
    await mutate(`/api/periods/${activeMonthYear}`, "PUT", { incomes });
  }

  async function saveAllocationsBatch(allocations: any[]) {
    if (!activeMonthYear) return;
    await mutate(`/api/periods/${activeMonthYear}`, "PUT", { allocations });
  }

  async function addIncome(payload: {
    title: string;
    amount: number;
    type: "INCOME" | "DEDUCTION";
    deductionType?: "PERCENTAGE" | "FIXED";
    percentageValue?: number;
    targetIncomeId?: string | null;
  }) {
    if (!snapshot) return;
    if (isDemoMode) {
      await demoStorage.addIncome(snapshot.id, payload);
      if (activeMonthYear) loadSnapshot(activeMonthYear);
      return;
    }
    const response = await fetch("/api/incomes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        periodId: snapshot.id,
        ...payload,
      }),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      throw new Error(data.error ?? "Gagal menambah item");
    }
    if (activeMonthYear) loadSnapshot(activeMonthYear);
  }

  async function addAllocation(payload: {
    title: string;
    group: "TABUNGAN" | "PENGELUARAN";
    allocationType: "PERCENTAGE" | "FIXED";
    percentageValue?: number;
    fixedValue?: number;
  }) {
    if (!snapshot) return;
    if (isDemoMode) {
      await demoStorage.addAllocation(snapshot.id, payload);
      if (activeMonthYear) loadSnapshot(activeMonthYear);
      return;
    }
    const amount = payload.allocationType === "FIXED" ? (payload.fixedValue ?? 0) : 0;
    const response = await fetch("/api/allocations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        periodId: snapshot.id,
        title: payload.title,
        group: payload.group,
        allocationType: payload.allocationType,
        percentageValue: payload.percentageValue ?? 0,
        amount,
      }),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      throw new Error(data.error ?? "Gagal menambah alokasi");
    }
    if (activeMonthYear) loadSnapshot(activeMonthYear);
  }

  async function editIncome(
    id: string,
    payload: {
      title: string;
      amount: number;
      type: "INCOME" | "DEDUCTION";
      deductionType?: "PERCENTAGE" | "FIXED";
      percentageValue?: number;
      targetIncomeId?: string | null;
    },
  ) {
    await mutate(`/api/incomes/${id}`, "PATCH", payload);
  }

  async function deleteIncome(id: string) {
    await mutate(`/api/incomes/${id}`, "DELETE");
  }

  async function editAllocation(
    id: string,
    payload: {
      title: string;
      group: "TABUNGAN" | "PENGELUARAN";
      allocationType: "PERCENTAGE" | "FIXED";
      percentageValue?: number;
      fixedValue?: number;
    },
  ) {
    await mutate(`/api/allocations/${id}`, "PATCH", payload);
  }

  async function deleteAllocation(id: string) {
    await mutate(`/api/allocations/${id}`, "DELETE");
  }

  async function renameTodo(id: string, taskName: string) {
    await mutate("/api/todos", "POST", { action: "UPDATE", payload: { id, taskName } });
  }

  async function deleteTodo(id: string) {
    await mutate("/api/todos", "POST", { action: "DELETE", payload: { id } });
  }

  async function addTodo(taskName: string) {
    if (!snapshot) return;
    await mutate("/api/todos", "POST", {
      action: "ADD",
      payload: { periodId: snapshot.id, taskName },
    });
  }

  async function seedTodosFromTemplates() {
    if (!snapshot) return;
    await mutate("/api/todos", "POST", {
      action: "SEED",
      payload: { periodId: snapshot.id },
    });
  }

  async function editLoan(
    id: string,
    payload: {
      sourceName: string;
      itemName: string;
      totalAmount: number;
      termMonths: number;
      monthlyInstallment: number;
    },
  ) {
    if (isDemoMode) {
      await demoStorage.editLoan(id, payload);
      loadLoans();
      return;
    }
    await fetch(`/api/loans/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    loadLoans();
  }

  async function deleteLoanPayment(loanId: string, paymentId: string) {
    if (isDemoMode) {
      await demoStorage.deleteLoanPayment(loanId, paymentId);
      loadLoans();
      if (activeMonthYear) loadSnapshot(activeMonthYear);
      return;
    }
    await fetch(`/api/loans/${loanId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_payment", paymentId }),
    });
    loadLoans();
  }

  async function deleteLoan(id: string) {
    if (isDemoMode) {
      await demoStorage.deleteLoan(id);
      loadLoans();
      return;
    }
    const response = await fetch(`/api/loans/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      throw new Error(data.error ?? "Gagal menghapus kasbon");
    }
    loadLoans();
  }

  async function deletePeriod(monthYear: string) {
    if (isDemoMode) {
      await demoStorage.deletePeriod(monthYear);
      const refreshed = await demoStorage.getPeriods();
      setPeriods(refreshed);
      setSnapshot(null);
      setCurrentMonthYear("");
      if (refreshed[0]) {
        selectMonth(refreshed[0].monthYear);
      } else {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("month");
        window.history.replaceState(null, "", `?${params.toString()}`);
      }
      return;
    }
    const response = await fetch(`/api/periods/${monthYear}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      throw new Error(data.error ?? "Gagal menghapus periode");
    }
    const refreshed = (await fetch("/api/periods", {
      cache: "no-store",
    }).then((res) => res.json())) as PeriodSummary[];
    setPeriods(refreshed);
    setSnapshot(null);
    setCurrentMonthYear("");
    if (refreshed[0]) {
      selectMonth(refreshed[0].monthYear);
    } else {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("month");
      window.history.replaceState(null, "", `?${params.toString()}`);
    }
  }

  const { toast, confirm } = useFeedback();

  async function handleDeletePeriod() {
    if (!activeMonthYear) return;
    const ok = await confirm({
      title: isEn ? "Delete Period" : "Hapus Periode",
      description: isEn
        ? `Delete period ${formatMonthYear(activeMonthYear)} along with all its data (income, allocations, todos, and loans)?`
        : `Hapus periode ${formatMonthYear(activeMonthYear)} beserta seluruh datanya (pemasukan, alokasi, todo, dan kasbon)?`,
    });
    if (ok) {
      void deletePeriod(activeMonthYear).catch((err: unknown) =>
        toast(err instanceof Error ? err.message : isEn ? "Failed to delete period" : "Gagal menghapus periode"),
      );
    }
  }

  async function createPeriod(payload: NewPeriodPayload) {
    if (isDemoMode) {
      await demoStorage.createPeriod(payload);
      const refreshed = await demoStorage.getPeriods();
      setPeriods(refreshed);
      selectMonth(payload.monthYear);
      return;
    }
    const response = await fetch("/api/periods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      throw new Error(data.error ?? "Gagal membuat periode");
    }
    const refreshed = (await fetch("/api/periods", {
      cache: "no-store",
    }).then((res) => res.json())) as PeriodSummary[];
    setPeriods(refreshed);
    selectMonth(payload.monthYear);
  }

  const totalGrossIncome =
    snapshot?.incomes
      .filter((i) => i.type === "INCOME")
      .reduce((sum, i) => sum + i.amount, 0) ?? 0;
  const totalDeductions =
    snapshot?.incomes
      .filter((i) => i.type === "DEDUCTION")
      .reduce((sum, i) => sum + i.amount, 0) ?? 0;
  const tabunganTotal =
    snapshot?.allocations
      .filter((a) => a.group === "TABUNGAN")
      .reduce((sum, a) => sum + a.allocatedAmount, 0) ?? 0;
  const pengeluaranTotal =
    snapshot?.allocations
      .filter((a) => a.group === "PENGELUARAN")
      .reduce((sum, a) => sum + a.allocatedAmount, 0) ?? 0;
  // Sisa = Basis C − Σ pengeluaran = Pemasukan Bersih − Σ semua alokasi
  const unallocated =
    (snapshot?.totalNetIncome ?? 0) - tabunganTotal - pengeluaranTotal;

  // Indikator kesetaraan: Total Pemasukan Kotor == Potongan + Tabungan + Pengeluaran + Sisa (Unallocated)
  const totalAllocatedAndDeducted =
    totalDeductions + tabunganTotal + pengeluaranTotal + unallocated;
  const isBalanced =
    Math.abs(totalGrossIncome - totalAllocatedAndDeducted) < 0.01;

  const latestPeriod = periods[0];
  const latestMonthYear = latestPeriod?.monthYear;
  const latestMonthYearName = latestMonthYear ? formatMonthYear(latestMonthYear) : undefined;
  const activeMonthName = activeMonthYear ? formatMonthYear(activeMonthYear) : undefined;
  const isViewingLatest = Boolean(activeMonthYear && latestMonthYear && activeMonthYear === latestMonthYear);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <AppSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        showInstallGuide={isDemoHost}
        latestMonthYear={latestMonthYear}
        latestMonthYearName={latestMonthYearName}
        isViewingLatest={isViewingLatest}
        onSelectLatestPeriod={() => {
          if (latestMonthYear) {
            setActiveTab("dashboard");
            selectMonth(latestMonthYear);
          }
        }}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Mobile-only branding strip */}
        <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border bg-card/95 px-4 backdrop-blur-sm md:hidden">
          <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <svg xmlns="http://www.w3.org/2000/svg" className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12V22H4V12" /><path d="M22 7H2v5h20V7z" /><path d="M12 22V7" /><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" /><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" /></svg>
          </div>
          <span className="font-semibold text-sm tracking-tight text-foreground">Bulananku</span>
          <div className="ml-auto flex items-center gap-1.5">
            {activeMonthName && (
              <span className="text-xs font-medium text-muted-foreground mr-1">{activeMonthName}</span>
            )}
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              title="Contact Developer"
              className="flex size-7 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            >
              <MessageSquare className="size-3.5" />
            </button>
            <a
              href="https://trakteer.id/pertamaks/tip"
              target="_blank"
              rel="noopener noreferrer"
              title="Support on Trakteer"
              className="flex size-7 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Coffee className="size-3.5" />
            </a>
            <LanguageToggle compact />
            <ThemeToggle compact />
          </div>
        </div>

        {/* Fixed Top Bar Header */}
        <header className="sticky top-0 z-30 flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border bg-background/95 px-4 py-3.5 backdrop-blur-sm md:h-16 md:py-0 md:px-8">
          {activeTab === "dashboard" ? (
            <>
              <div>
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                  {isEn ? "Monthly Summary" : "Ringkasan Bulanan"}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {isEn ? "Manage and track your household cash flow" : "Kelola dan pantau arus keuangan keluarga"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {isDemoMode && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      resetDemoStore();
                      demoStorage.getPeriods().then((data) => {
                        setPeriods(data);
                        if (data[0]) {
                          setCurrentMonthYear(data[0].monthYear);
                          loadSnapshot(data[0].monthYear);
                        }
                      });
                      loadLoans();
                      loadTemplates();
                    }}
                  >
                    {isEn ? "Reset Demo Data" : "Reset Data Contoh"}
                  </Button>
                )}
                <div data-tour="month-selector">
                  <MonthSelector
                    periods={periods}
                    currentMonthYear={activeMonthYear}
                    onSelect={selectMonth}
                    onNewPeriod={openNewPeriod}
                    onDeletePeriod={handleDeletePeriod}
                  />
                </div>
              </div>
            </>
          ) : activeTab === "kasbon" ? (
            <div>
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                {isEn ? "Savings Loans" : "Kasbon Tabungan"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {isEn ? "Manage internal loans from family savings" : "Kelola pinjaman dari tabungan keluarga"}
              </p>
            </div>
          ) : activeTab === "simulation" ? (
            <div>
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                {isEn ? "Financial Simulation" : "Simulasi Keuangan"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {isEn ? "Experiment with budget allocation scenarios" : "Eksperimen skenario alokasi dana"}
              </p>
            </div>
          ) : activeTab === "install" ? (
            <div>
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                Install Guide
              </h1>
              <p className="text-xs text-muted-foreground">
                {isEn ? "Deploy Bulananku to your own Cloudflare account" : "Deploy Bulananku ke akun Cloudflare kamu sendiri"}
              </p>
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                  {isEn ? "Settings" : "Pengaturan"}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {isEn ? "Manage monthly to-do templates and preferences" : "Kelola template to-do awal bulan dan preferensi"}
                </p>
              </div>
            </>
          )}
        </header>

        {/* Scrollable Dashboard Body with Inner Edge Fade Blur Mask */}
        <main className="flex-1 overflow-y-auto no-scrollbar p-4 md:p-8 pt-4 pb-20 md:pb-8 [mask-image:linear-gradient(to_bottom,transparent_0%,black_16px,black_calc(100%-16px),transparent_100%)]">
          <div className="space-y-6">
            {activeTab === "install" ? (
              <InstallGuideView />
            ) : activeTab === "settings" ? (
              <SettingsView
                templates={templates}
                onAdd={addTemplate}
                onRename={renameTemplate}
                onToggleActive={toggleTemplateActive}
                onDelete={deleteTemplate}
              />
            ) : activeTab === "kasbon" ? (
              <LoanTracker
                loans={loans}
                savingsBuckets={
                  snapshot?.allocations
                    .filter((a) => a.group === "TABUNGAN")
                    .map((a) => a.title) ?? []
                }
                onAddLoan={addLoan}
                onPayInstallment={payInstallment}
                onEditLoan={editLoan}
                onDeletePayment={deleteLoanPayment}
                onDeleteLoan={deleteLoan}
              />
            ) : activeTab === "simulation" ? (
              <SimulationView
                latestSnapshot={snapshot || prefill}
                onApplyToNewPeriod={(simData) => {
                  if (simData.incomes && simData.allocationSettings) {
                    const syntheticSnapshot: PeriodSnapshot = {
                      id: "sim-prefill",
                      monthYear: activeMonthYear || "2026-09",
                      totalNetIncome: 0,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                      incomes: simData.incomes.map((i, idx) => ({
                        id: `sim-inc-${idx}`,
                        periodId: "sim-prefill",
                        title: i.title,
                        amount: i.amount,
                        type: i.type,
                        deductionType: i.deductionType || "FIXED",
                        percentageValue: i.percentageValue ?? null,
                        targetIncomeId: i.targetIncomeId ?? null,
                        isDone: false,
                      })),
                      allocations: simData.allocationSettings.map((a, idx) => ({
                        id: `sim-alloc-${idx}`,
                        periodId: "sim-prefill",
                        title: a.title,
                        group: a.group,
                        allocationType: a.allocationType,
                        percentageValue: a.percentageValue ?? null,
                        allocatedAmount: a.fixedValue ?? 0,
                        isDone: false,
                      })),
                      todos: [],
                    };
                    setPrefill(syntheticSnapshot);
                    setNewPeriodOpen(true);
                  }
                }}
              />
            ) : (
              <>
                {error && (
                  <Card className="border-red-200 bg-red-50">
                    <CardContent className="py-4 text-sm text-destructive">
                      {error}
                    </CardContent>
                  </Card>
                )}

                {loading ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-28 rounded-lg" />
                    ))}
                  </div>
                ) : !snapshot ? (
                  <Card className="border-dashed">
                    <CardContent className="flex flex-col items-center gap-4 py-16">
                      <p className="text-muted-foreground">
                        {isEn ? "No periods yet. Start by creating your first month." : "Belum ada periode. Mulai dengan membuat bulan pertama."}
                      </p>
                      <Button onClick={openNewPeriod}>
                        {isEn ? "Create First Period" : "Buat Periode Pertama"}
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <>
                    {/* 2-Row Optimized Cards Grid for Desktop */}
                    <div className="space-y-3">
                      {/* Row 1: Total Pemasukan | Total Potongan | Pemasukan Bersih */}
                      <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
                        <StatCard
                          label={isEn ? "Total Income" : "Total Pemasukan"}
                          tag={isEn ? "Gross" : "Kotor"}
                          value={formatIDR(totalGrossIncome)}
                          sublabel={isEn ? "All Items" : "Semua Item"}
                        />
                        <StatCard
                          label={isEn ? "Total Deductions" : "Total Potongan"}
                          tag="Deduction"
                          tone="destructive"
                          value={formatIDR(totalDeductions)}
                          sublabel={isEn ? "Deducted from Income" : "Dipotong dari Pemasukan"}
                        />
                        <StatCard
                          label={isEn ? "Net Income" : "Pemasukan Bersih"}
                          tag="Net"
                          tone="primary"
                          value={formatIDR(snapshot.totalNetIncome)}
                          sublabel={isEn ? "After Deductions" : "Pasca Potongan"}
                        />
                      </div>

                      {/* Row 2: Total Tabungan | Total Pengeluaran | Sisa Uang */}
                      <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
                        <StatCard
                          label={isEn ? "Total Savings" : "Total Tabungan"}
                          tag={isEn ? "Allocation" : "Alokasi"}
                          value={formatIDR(tabunganTotal)}
                          sublabel={isEn ? "Savings Group" : "Grup Tabungan"}
                        />
                        <StatCard
                          label={isEn ? "Total Expenses" : "Total Pengeluaran"}
                          tag={isEn ? "Routine" : "Rutin"}
                          value={formatIDR(pengeluaranTotal)}
                          sublabel={isEn ? "Monthly Expense Group" : "Grup Pos Pengeluaran Bulanan"}
                        />
                        <StatCard
                          label={isEn ? "Remaining Cash" : "Sisa Uang"}
                          tag="Free Cash"
                          value={formatIDR(unallocated)}
                          sublabel={isEn ? "Unallocated" : "Belum Teralokasi"}
                        />
                      </div>
                    </div>

                    {/* Balance Status Banner */}
                    <div
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${isBalanced
                        ? "border-border bg-card text-foreground"
                        : "border-destructive/30 bg-destructive/5 text-destructive"
                        }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`flex size-4 items-center justify-center rounded-sm text-[10px] font-semibold ${isBalanced ? "bg-primary text-primary-foreground" : "bg-destructive text-white"}`}>
                          {isBalanced ? "✓" : "!"}
                        </span>
                        <p className="font-medium text-xs">
                          {isBalanced
                            ? (isEn ? "Balance Status: Balanced" : "Status Kesetaraan: Sesuai (Balanced)")
                            : (isEn ? "Balance Status: Unbalanced" : "Status Kesetaraan: Tidak Seimbang")}
                        </p>
                      </div>
                      <div className="rounded-sm bg-secondary px-2.5 py-1 font-mono text-[11px] tabular-nums text-secondary-foreground">
                        {formatIDR(totalGrossIncome)} = {formatIDR(totalDeductions)} +{" "}
                        {formatIDR(tabunganTotal)} + {formatIDR(pengeluaranTotal)} +{" "}
                        {formatIDR(unallocated)}
                      </div>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-3">
                      <div className="space-y-6 lg:col-span-2 min-w-0">
                        <div data-tour="income-section">
                          <IncomeSection
                            incomes={snapshot.incomes}
                            totalNetIncome={snapshot.totalNetIncome}
                            onToggleIsDone={toggleIncomeIsDone}
                            onSaveBatch={saveIncomesBatch}
                            onAdd={addIncome}
                            onEdit={editIncome}
                            onDelete={deleteIncome}
                          />
                        </div>
                        <div data-tour="allocation-table">
                          <AllocationTable
                            allocations={snapshot.allocations}
                            onToggleIsDone={toggleAllocationIsDone}
                            onSaveBatch={saveAllocationsBatch}
                            onAdd={addAllocation}
                            onEdit={editAllocation}
                            onDelete={deleteAllocation}
                          />
                        </div>
                      </div>
                      <div className="space-y-6" data-tour="todo-checklist">
                        <TodoChecklist
                          todos={snapshot.todos}
                          onToggle={toggleTodo}
                          onRename={renameTodo}
                          onDelete={deleteTodo}
                          onAdd={addTodo}
                          onSeedFromTemplates={seedTodosFromTemplates}
                          hasActiveTemplates={templates.some((t) => t.isActive)}
                        />
                        <LoanHighlightCard
                          loans={loans}
                          onNavigate={() => setActiveTab("kasbon")}
                        />
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </main>

        {newPeriodOpen && (
          <NewPeriodDialog
            onOpenChange={setNewPeriodOpen}
            previous={prefill ?? snapshot}
            activeLoans={loans}
            onCreate={createPeriod}
          />
        )}

        {templateOpen && (
          <TodoTemplateManager
            onOpenChange={setTemplateOpen}
            templates={templates}
            onAdd={addTemplate}
            onRename={renameTemplate}
            onToggleActive={toggleTemplateActive}
            onDelete={deleteTemplate}
          />
        )}
        <ContactDeveloperDialog open={contactOpen} onOpenChange={setContactOpen} />
      </div>
    </div>
  );
}
