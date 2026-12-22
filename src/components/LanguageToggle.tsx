"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { locale, toggleLocale } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLocale}
      title={locale === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
      className={`flex items-center gap-2 rounded-md border border-border bg-card text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer ${
        compact ? "size-7 justify-center p-0" : "w-full px-2.5 py-1.5"
      }`}
    >
      <Languages className="size-3.5 shrink-0" />
      {!compact && <span>{locale === "id" ? "Bahasa: ID" : "Language: EN"}</span>}
    </button>
  );
}
