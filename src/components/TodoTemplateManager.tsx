"use client";

import { useState } from "react";
import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import type { TodoTemplate } from "@/lib/types";

type Props = {
  onOpenChange: (open: boolean) => void;
  templates: TodoTemplate[];
  onAdd: (taskName: string) => Promise<void>;
  onRename: (id: string, taskName: string) => Promise<void>;
  onToggleActive: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

export function TodoTemplateManager({
  onOpenChange,
  templates,
  onAdd,
  onRename,
  onToggleActive,
  onDelete,
}: Props) {
  const [newTask, setNewTask] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!newTask.trim() || busy) return;
    setBusy(true);
    try {
      await onAdd(newTask.trim());
      setNewTask("");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menambah");
    } finally {
      setBusy(false);
    }
  }

  function startRename(template: TodoTemplate) {
    setEditingId(template.id);
    setDraftName(template.taskName);
  }

  async function saveRename() {
    if (!editingId || busy) return;
    if (!draftName.trim()) {
      setEditingId(null);
      return;
    }
    setBusy(true);
    try {
      await onRename(editingId, draftName.trim());
      setEditingId(null);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setBusy(false);
    }
  }

  function handleDelete(template: TodoTemplate) {
    if (window.confirm(`Hapus template "${template.taskName}"? Periode yang sudah ada tidak terpengaruh.`)) {
      void onDelete(template.id).catch((err: unknown) =>
        window.alert(err instanceof Error ? err.message : "Gagal menghapus"),
      );
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListChecks className="size-4" /> To-Do Awal Bulan
          </DialogTitle>
          <DialogDescription>
            Daftar tugas yang otomatis disalin ke setiap periode baru.
            Menonaktifkan atau menghapus di sini tidak mengubah periode yang
            sudah ada.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAdd} className="flex items-center gap-2 py-2">
          <Label htmlFor="template-new" className="sr-only">
            Tugas baru
          </Label>
          <Input
            id="template-new"
            placeholder="Tugas baru, e.g., Transfer Malang"
            value={newTask}
            onChange={(event) => setNewTask(event.target.value)}
          />
          <Button type="submit" variant="outline" disabled={busy}>
            <Plus /> Tambah
          </Button>
        </form>

        <div className="max-h-[50vh] space-y-1 overflow-y-auto">
          {templates.map((template) => (
            <div
              key={template.id}
              className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50"
            >
              <Checkbox
                checked={template.isActive}
                aria-label={`Aktifkan ${template.taskName}`}
                onCheckedChange={(checked) =>
                  void onToggleActive(template.id, checked === true).catch(
                    (err: unknown) =>
                      window.alert(
                        err instanceof Error ? err.message : "Gagal menyimpan",
                      ),
                  )
                }
              />
              {editingId === template.id ? (
                <Input
                  autoFocus
                  className="h-8 flex-1"
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void saveRename();
                    if (event.key === "Escape") setEditingId(null);
                  }}
                  onBlur={() => void saveRename()}
                />
              ) : (
                <span
                  className={
                    template.isActive
                      ? "flex-1"
                      : "flex-1 text-muted-foreground line-through"
                  }
                >
                  {template.taskName}
                </span>
              )}
              {editingId !== template.id && (
                <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label="Edit"
                    onClick={() => startRename(template)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label="Hapus"
                    onClick={() => handleDelete(template)}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
              )}
            </div>
          ))}
          {templates.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Belum ada template. Tambahkan tugas pertama di atas.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
