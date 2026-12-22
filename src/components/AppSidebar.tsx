"use client";

import { Calculator, Coffee, HandCoins, HelpCircle, LayoutDashboard, MessageSquare, Rocket, Settings, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { CoachmarkTour } from "@/components/CoachmarkTour";
import { ContactDeveloperDialog } from "@/components/ContactDeveloperDialog";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useLanguage } from "@/lib/i18n";
import packageJson from "../../package.json";

type Props = {
  activeTab: "dashboard" | "kasbon" | "simulation" | "settings" | "install";
  onTabChange: (tab: "dashboard" | "kasbon" | "simulation" | "settings" | "install") => void;
  showInstallGuide?: boolean;
  latestMonthYear?: string;
  latestMonthYearName?: string;
  isViewingLatest?: boolean;
  onSelectLatestPeriod?: () => void;
};

export function AppSidebar({
  activeTab,
  onTabChange,
  showInstallGuide = false,
  latestMonthYearName,
  isViewingLatest = true,
  onSelectLatestPeriod,
}: Props) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const done = window.localStorage.getItem("bulananku_tour_done_v1");
      if (!done) {
        setTourOpen(true);
      }
    }
  }, []);

  function handleCloseTour() {
    setTourOpen(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("bulananku_tour_done_v1", "1");
    }
  }
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const navItems = [
    {
      id: "dashboard" as const,
      label: isEn ? "Home" : "Beranda",
      icon: LayoutDashboard,
    },
    {
      id: "kasbon" as const,
      label: isEn ? "Loans" : "Kasbon",
      icon: HandCoins,
    },
    {
      id: "simulation" as const,
      label: isEn ? "Simulation" : "Simulasi",
      icon: Calculator,
    },
    {
      id: "settings" as const,
      label: isEn ? "Settings" : "Pengaturan",
      icon: Settings,
    },
    ...(showInstallGuide
      ? [
        {
          id: "install" as const,
          label: "Install Guide",
          icon: Rocket,
        },
      ]
      : []),
  ];

  return (
    <>
      {/* ── DESKTOP SIDEBAR (md and above) ── */}
      <aside
        className={`hidden md:flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-200 ${isCollapsed ? "w-16" : "w-56"
          }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
          <div className={`flex items-center gap-2.5 ${isCollapsed ? "justify-center w-full" : ""}`}>
            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer"
              title={isCollapsed ? "Perluas Sidebar" : "Ciutkan Sidebar"}
            >
              <Wallet className="size-4" />
            </button>
            {!isCollapsed && (
              <div className="min-w-0">
                <h2 className="text-sm font-semibold tracking-tight text-foreground">Bulananku</h2>
                <p className="text-[11px] text-muted-foreground truncate">
                  {isEn ? "Household Finance" : "Keuangan Rumah Tangga"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-1 px-2.5 py-4">
          {!isCollapsed && (
            <div className="px-2.5 pb-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
              Menu
            </div>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                data-tour={`nav-${item.id}`}
                type="button"
                title={isCollapsed ? item.label : undefined}
                onClick={() => onTabChange(item.id)}
                className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 cursor-pointer ${isCollapsed ? "justify-center px-0" : ""
                  } ${isActive
                    ? "bg-sidebar-accent text-foreground font-medium"
                    : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
                  }`}
              >
                <Icon className={`size-4 shrink-0 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                {!isCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Footer / Support, Contact, Theme Toggle & Active Period Badge */}
        <div className="p-2.5 border-t border-sidebar-border space-y-2">
          <div className={`flex flex-wrap items-center gap-1.5 ${isCollapsed ? "flex-col" : "justify-center"}`}>
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              title={isEn ? "Contact Developer" : "Hubungi Pengembang"}
              aria-label={isEn ? "Contact Developer" : "Hubungi Pengembang"}
              className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            >
              <MessageSquare className="size-3.5 shrink-0" />
            </button>
            <a
              href="https://trakteer.id/pertamaks/tip"
              target="_blank"
              rel="noopener noreferrer"
              title={isEn ? "Support on Trakteer" : "Traktir di Trakteer"}
              aria-label={isEn ? "Support on Trakteer" : "Traktir di Trakteer"}
              className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Coffee className="size-3.5 shrink-0" />
            </a>
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              title={isEn ? "App Tour" : "Panduan Aplikasi"}
              aria-label={isEn ? "App Tour" : "Panduan Aplikasi"}
              className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            >
              <HelpCircle className="size-3.5 shrink-0" />
            </button>
            <LanguageToggle compact />
            <ThemeToggle compact />
          </div>
          {latestMonthYearName && (
            <button
              type="button"
              onClick={onSelectLatestPeriod}
              title={
                !isViewingLatest
                  ? `Kembali ke periode aktif: ${latestMonthYearName}`
                  : `Periode Aktif: ${latestMonthYearName}`
              }
              className={`w-full text-left rounded-md p-2.5 text-xs border transition-colors cursor-pointer ${!isViewingLatest
                ? "bg-accent border-primary/30 hover:border-primary/50 text-foreground"
                : "bg-card border-border hover:bg-accent/50 text-foreground"
                } ${isCollapsed ? "text-center px-1" : ""}`}
            >
              {!isCollapsed ? (
                <>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-muted-foreground text-[10px] uppercase font-medium tracking-wider">
                      {isEn ? "Active Period" : "Periode Aktif"}
                    </span>
                    {!isViewingLatest && (
                      <span className="inline-block size-1.5 rounded-full bg-primary" title="Klik untuk kembali" />
                    )}
                  </div>
                  <p className="font-medium text-foreground mt-0.5 text-xs truncate">
                    {latestMonthYearName}
                  </p>
                  {!isViewingLatest && (
                    <p className="text-[11px] text-primary mt-1 font-medium">
                      {isEn ? "Open this period" : "Buka periode ini"} &rarr;
                    </p>
                  )}
                  <ContactDeveloperDialog open={contactOpen} onOpenChange={setContactOpen} />
                </>
              ) : (
                <div className="flex flex-col items-center">
                  {!isViewingLatest && (
                    <span className="size-1.5 rounded-full bg-primary mb-1" />
                  )}
                  <span className="font-medium text-[10px] text-muted-foreground">
                    {latestMonthYearName.split(" ")[0]?.slice(0, 3)}
                  </span>
                </div>
              )}
            </button>
          )}
          <div className={`pt-1 flex items-center ${isCollapsed ? "flex-col gap-1" : "justify-between gap-2"}`}>
            {!isCollapsed ? (
              <div className="flex items-center min-w-0">
                <img
                  src="/pertamaks-studio-light.png"
                  alt="Pertamaks Studio"
                  className="h-8 w-auto object-contain dark:hidden"
                />
                <img
                  src="/pertamaks-studio-dark.png"
                  alt="Pertamaks Studio"
                  className="h-8 w-auto object-contain hidden dark:block"
                />
              </div>
            ) : (
              <>
                <img
                  src="/pertamaks-icon-light.png"
                  alt="Pertamaks Studio"
                  title="Brought to you by Pertamaks Studio"
                  className="size-4 object-contain dark:hidden"
                />
                <img
                  src="/pertamaks-icon-dark.png"
                  alt="Pertamaks Studio"
                  title="Brought to you by Pertamaks Studio"
                  className="size-4 object-contain hidden dark:block"
                />
              </>
            )}
            <span className="text-[10px] font-mono text-muted-foreground/70 shrink-0">
              v{packageJson.version}
            </span>
          </div>
        </div>
      </aside>

      {/* ── MOBILE BOTTOM TAB BAR (below md) ── */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex h-14 items-stretch border-t border-border bg-card/95 backdrop-blur-sm md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 transition-colors ${isActive ? "text-primary" : "text-muted-foreground"
                }`}
            >
              <Icon className="size-4.5" />
              <span className={`text-[10px] leading-none ${isActive ? "font-semibold" : "font-medium"}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
      <ContactDeveloperDialog open={contactOpen} onOpenChange={setContactOpen} />
      <CoachmarkTour open={tourOpen} onClose={handleCloseTour} />
    </>
  );
}
