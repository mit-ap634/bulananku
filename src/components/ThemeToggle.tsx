"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = saved ? saved === "dark" : prefersDark;
    document.documentElement.classList.toggle("dark", dark);
    setIsDark(dark);
  }, []);

  function toggle() {
    const next = !isDark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setIsDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={
        isDark
          ? isEn ? "Switch to Light Mode" : "Ganti ke Mode Terang"
          : isEn ? "Switch to Dark Mode" : "Ganti ke Mode Gelap"
      }
      className={`flex items-center gap-2 rounded-md border border-border bg-card text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer ${
        compact ? "size-7 justify-center p-0" : "w-full px-2.5 py-1.5"
      }`}
    >
      {isDark ? <Sun className="size-3.5 shrink-0" /> : <Moon className="size-3.5 shrink-0" />}
      {!compact && (
        <span>
          {isDark
            ? isEn ? "Light Mode" : "Mode Terang"
            : isEn ? "Dark Mode" : "Mode Gelap"}
        </span>
      )}
    </button>
  );
}
