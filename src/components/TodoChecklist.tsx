"use client";

import { useState } from "react";
import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import type { MonthlyTodo } from "@/lib/types";

type Props = {
  todos: MonthlyTodo[];
  onToggle: (id: string) => void;
  onRename: (id: string, taskName: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAdd: (taskName: string) => Promise<void>;
  onSeedFromTemplates: () => Promise<void>;
  hasActiveTemplates: boolean;
};

export function TodoChecklist({ todos, onToggle, onRename, onDelete, onAdd, onSeedFromTemplates, hasActiveTemplates }: Props) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [isEditingSection, setIsEditingSection] = useState(false);
  const [editing, setEditing] = useState<MonthlyTodo | null>(null);
  const [taskName, setTaskName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Inline add state
  const [addingNew, setAddingNew] = useState(false);
  const [newTaskName, setNewTaskName] = useState("");
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [seedSubmitting, setSeedSubmitting] = useState(false);

  const doneCount = todos.filter((todo) => todo.isDone).length;

  function openEdit(todo: MonthlyTodo) {
    setEditing(todo);
    setTaskName(todo.taskName);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    if (!taskName.trim()) {
      window.alert("Nama tugas wajib diisi");
      return;
    }
    setSubmitting(true);
    try {
      await onRename(editing.id, taskName.trim());
      setEditing(null);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSubmitting(false);
    }
  }

  function handleDelete(todo: MonthlyTodo) {
    if (window.confirm(`Hapus tugas "${todo.taskName}" dari periode ini?`)) {
      void onDelete(todo.id).catch((err: unknown) =>
        window.alert(err instanceof Error ? err.message : "Gagal menghapus"),
      );
    }
  }

  async function handleAddSubmit(event: React.FormEvent) {
    event.preventDefault();
    const name = newTaskName.trim();
    if (!name) return;
    setAddSubmitting(true);
    try {
      await onAdd(name);
      setNewTaskName("");
      setAddingNew(false);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menambah tugas");
    } finally {
      setAddSubmitting(false);
    }
  }

  function handleAddKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setAddingNew(false);
      setNewTaskName("");
    }
  }

  return (
    <Card className={isEditingSection ? "ring-2 ring-emerald-500/20 border-emerald-500/30" : ""}>
      <CardHeader className="flex flex-col gap-1.5 p-6 pb-2">
        <div className="flex items-center justify-between gap-4 w-full">
          <div className="flex items-center gap-2">
            <ListChecks className="size-4 text-foreground" />
            <CardTitle className="text-base font-bold text-foreground">
              {isEn ? "Monthly To-Do" : "To-Do Awal Bulan"}
            </CardTitle>
            <span className="text-xs text-muted-foreground ml-1">
              ({doneCount}/{todos.length})
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isEditingSection ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-md gap-1 text-xs"
                  onClick={() => setAddingNew(true)}
                >
                  <Plus className="size-3.5" /> Tambah
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 rounded-md text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setIsEditingSection(false);
                    setAddingNew(false);
                  }}
                >
                  Selesai
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
                title="Kelola To-Do"
                onClick={() => setIsEditingSection(true)}
              >
                <Pencil className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {todos.map((todo) => (
          <div key={todo.id} className="group flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50">
            <label className="flex flex-1 cursor-pointer items-center gap-3">
              <Checkbox
                checked={todo.isDone}
                onCheckedChange={() => onToggle(todo.id)}
              />
              <span
                className={
                  todo.isDone ? "text-muted-foreground line-through" : undefined
                }
              >
                {todo.taskName}
              </span>
            </label>
            {isEditingSection && (
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Edit"
                  onClick={() => openEdit(todo)}
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-destructive"
                  aria-label="Hapus"
                  onClick={() => handleDelete(todo)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
        ))}

        {todos.length === 0 && !addingNew && (
          <div className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-5 text-center">
            <ListChecks className="mx-auto mb-2 size-7 text-muted-foreground/60" />
            <p className="text-sm font-medium text-muted-foreground">
              {isEn ? "No tasks for this month yet" : "Belum ada tugas untuk bulan ini"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {isEn ? "Auto-generate from master template, or add manually." : "Generate otomatis dari master template, atau tambah manual."}
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-3 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground"
              disabled={seedSubmitting}
              onClick={async () => {
                setSeedSubmitting(true);
                try {
                  await onSeedFromTemplates();
                } catch (err) {
                  window.alert(err instanceof Error ? err.message : "Gagal generate todo");
                } finally {
                  setSeedSubmitting(false);
                }
              }}
            >
              {seedSubmitting ? "Generating…" : "Generate dari Template"}
            </Button>
          </div>
        )}

        {/* Inline add row */}
        {addingNew ? (
          <form onSubmit={handleAddSubmit} className="flex items-center gap-2 pt-1">
            <Input
              autoFocus
              value={newTaskName}
              onChange={(e) => setNewTaskName(e.target.value)}
              onKeyDown={handleAddKeyDown}
              placeholder="Nama tugas baru…"
              className="h-8 text-sm"
              disabled={addSubmitting}
            />
            <Button type="submit" size="sm" className="h-8 px-3" disabled={addSubmitting || !newTaskName.trim()}>
              {addSubmitting ? "…" : "Tambah"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-muted-foreground"
              onClick={() => { setAddingNew(false); setNewTaskName(""); }}
              disabled={addSubmitting}
            >
              Batal
            </Button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingNew(true)}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
          >
            <Plus className="size-3.5" />
            <span>Tambah tugas…</span>
          </button>
        )}
      </CardContent>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSave} noValidate>
            <DialogHeader>
              <DialogTitle>Edit Tugas</DialogTitle>
              <DialogDescription>
                Ubah nama tugas untuk periode ini.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="todo-edit-name">Nama Tugas</Label>
                <Input
                  id="todo-edit-name"
                  value={taskName}
                  onChange={(event) => setTaskName(event.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={submitting}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
