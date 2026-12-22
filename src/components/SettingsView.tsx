"use client";

import { useState } from "react";
import { CheckCircle2, ListChecks, Plus, Trash2, Pencil, Sparkles, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/lib/i18n";
import type { TodoTemplate } from "@/lib/types";

type Props = {
  templates: TodoTemplate[];
  onAdd: (taskName: string) => Promise<void>;
  onRename: (id: string, taskName: string) => Promise<void>;
  onToggleActive: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

export function SettingsView({
  templates,
  onAdd,
  onRename,
  onToggleActive,
  onDelete,
}: Props) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [newTitle, setNewTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    setSubmitting(true);
    try {
      await onAdd(newTitle.trim());
      setNewTitle("");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menambah template");
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(template: TodoTemplate) {
    setEditingId(template.id);
    setEditTitle(template.taskName);
  }

  async function handleSaveEdit(id: string) {
    if (!editTitle.trim()) return;
    setSubmitting(true);
    try {
      await onRename(id, editTitle.trim());
      setEditingId(null);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSubmitting(false);
    }
  }

  function handleDelete(template: TodoTemplate) {
    if (window.confirm(`Hapus template "${template.taskName}"?`)) {
      void onDelete(template.id).catch((err: unknown) =>
        window.alert(err instanceof Error ? err.message : "Gagal menghapus"),
      );
    }
  }

  return (
    <div className="space-y-6">

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Master To-Do Awal Bulan Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="size-4 text-primary" /> {isEn ? "Monthly To-Do Master" : "Master To-Do Awal Bulan"}
              </CardTitle>
              <CardDescription>
                {isEn
                  ? "Standard task list that is automatically copied into every new monthly period."
                  : "Daftar tugas standar yang akan otomatis disalin ke setiap periode bulan baru."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleAdd} className="flex gap-2">
                <Input
                  placeholder={isEn ? "Add new task (e.g. Pay bills, Credit card)..." : "Tambah tugas baru (e.g. Transfer Malang, Kartu Belanja)..."}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
                <Button type="submit" disabled={submitting || !newTitle.trim()}>
                  <Plus className="size-4" /> {isEn ? "Add" : "Tambah"}
                </Button>
              </form>

              <Separator />

              <div className="space-y-2">
                {templates.length === 0 && (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    {isEn ? "No monthly to-do templates yet." : "Belum ada template tugas awal bulan."}
                  </p>
                )}
                {templates.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/30"
                  >
                    {editingId === t.id ? (
                      <div className="flex flex-1 items-center gap-2">
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                        />
                        <Button
                          size="sm"
                          onClick={() => handleSaveEdit(t.id)}
                          disabled={submitting}
                        >
                          Simpan
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                        >
                          Batal
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleActive(t.id, !t.isActive)}
                            className="text-muted-foreground hover:text-primary"
                          >
                            <CheckCircle2
                              className={`size-5 ${
                                t.isActive ? "fill-emerald-600 text-white" : "text-muted-foreground/40"
                              }`}
                            />
                          </button>
                          <div>
                            <p
                              className={`text-sm font-medium ${
                                !t.isActive ? "text-muted-foreground line-through" : ""
                              }`}
                            >
                              {t.taskName}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Badge variant={t.isActive ? "secondary" : "outline"} className="text-[10px]">
                            {t.isActive ? "Aktif" : "Non-aktif"}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => startEdit(t)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => handleDelete(t)}
                          >
                            <Trash2 className="size-3.5 text-destructive" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Informational Sidebar Cards */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-muted-foreground" /> {isEn ? "About App" : "Tentang Aplikasi"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground leading-relaxed">
              <p>
                <strong className="text-foreground">bulananku</strong>{" "}
                {isEn
                  ? "is designed for monthly standalone snapshot-based household budgeting."
                  : "dirancang untuk pengelolaan anggaran rumah tangga berbasis snapshot mandiri per bulan."}
              </p>
              <p>
                {isEn
                  ? "Changes to master settings on this page will apply to upcoming new periods."
                  : "Perubahan pada pengaturan master di halaman ini akan berlaku untuk periode baru yang akan datang."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4 text-primary" /> {isEn ? "Snapshot Safety" : "Keamanan Snapshot"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground leading-relaxed">
              {isEn
                ? "Historical data from previous months will not be affected if you modify or delete master to-do templates."
                : "Data historis bulan sebelumnya tidak akan terpengaruh jika Anda mengubah atau menghapus template master todo."}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
