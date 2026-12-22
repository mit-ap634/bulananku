"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";

type ToastItem = {
  id: string;
  message: string;
  variant: "error" | "success";
};

type ConfirmOptions = {
  title?: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
};

type FeedbackContextValue = {
  toast: (message: string, variant?: "error" | "success") => void;
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
};

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const toast = useCallback(
    (message: string, variant: "error" | "success" = "error") => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    [],
  );

  const confirm = useCallback((options: ConfirmOptions | string) => {
    const normalized: ConfirmOptions =
      typeof options === "string" ? { description: options } : options;
    setConfirmState(normalized);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  function handleConfirmClose(result: boolean) {
    setConfirmState(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  }

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-sm animate-in fade-in slide-in-from-bottom-2 ${
              t.variant === "error"
                ? "border-destructive/40 bg-destructive/95 text-destructive-foreground"
                : "border-border bg-card/95 text-foreground"
            }`}
          >
            {t.variant === "error" ? (
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-primary" />
            )}
            <span className="flex-1 leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== t.id))
              }
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label={isEn ? "Close" : "Tutup"}
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) handleConfirmClose(false);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmState?.title ?? (isEn ? "Confirm" : "Konfirmasi")}
            </DialogTitle>
            <DialogDescription>
              {confirmState?.description}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleConfirmClose(false)}
            >
              {confirmState?.cancelText ?? (isEn ? "Cancel" : "Batal")}
            </Button>
            <Button
              type="button"
              variant={confirmState?.destructive === false ? "default" : "destructive"}
              onClick={() => handleConfirmClose(true)}
            >
              {confirmState?.confirmText ?? (isEn ? "Delete" : "Hapus")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback must be used within a FeedbackProvider");
  }
  return ctx;
}
