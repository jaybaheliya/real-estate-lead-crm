"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgeIndianRupee,
  Building2,
  Calculator,
  CalendarCheck2,
  FileSpreadsheet,
  Kanban,
  Languages,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  Search,
  Settings,
  Sun,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/format";
import { useLanguage, type TranslationKey } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { RealtimeLeadListener } from "@/components/realtime-lead-listener";
import { NewLeadDialog } from "@/components/new-lead-dialog";
import { CommandPalette } from "@/components/command-palette";
import { createClient } from "@/lib/supabase/client";
import type { Agent } from "@/types/database";

const NAV_SECTIONS: {
  sectionKey: TranslationKey;
  items: { href: string; labelKey: TranslationKey; icon: React.ElementType }[];
}[] = [
  {
    sectionKey: "sec_core",
    items: [
      { href: "/today", labelKey: "nav_today", icon: Sun },
      { href: "/dashboard", labelKey: "nav_dashboard", icon: LayoutDashboard },
      { href: "/leads", labelKey: "nav_leads", icon: Users },
      { href: "/pipeline", labelKey: "nav_pipeline", icon: Kanban },
    ],
  },
  {
    sectionKey: "sec_sales",
    items: [
      { href: "/inventory", labelKey: "nav_inventory", icon: Building2 },
      { href: "/visits", labelKey: "nav_visits", icon: CalendarCheck2 },
      { href: "/deals", labelKey: "nav_deals", icon: BadgeIndianRupee },
      { href: "/tools", labelKey: "nav_tools", icon: Calculator },
    ],
  },
  {
    sectionKey: "sec_growth",
    items: [
      { href: "/agents", labelKey: "nav_agents", icon: UserCheck },
      { href: "/leaderboard", labelKey: "nav_leaderboard", icon: Trophy },
      { href: "/import", labelKey: "nav_import", icon: FileSpreadsheet },
      { href: "/meta", labelKey: "nav_meta", icon: Megaphone },
      { href: "/settings", labelKey: "nav_settings", icon: Settings },
    ],
  },
];

const MOBILE_PRIMARY_NAV: {
  href: string;
  labelKey: TranslationKey;
  icon: React.ElementType;
}[] = [
  { href: "/today", labelKey: "nav_today", icon: Sun },
  { href: "/leads", labelKey: "nav_leads", icon: Users },
  { href: "/pipeline", labelKey: "nav_pipeline", icon: Kanban },
  { href: "/inventory", labelKey: "nav_inventory", icon: Building2 },
  { href: "/visits", labelKey: "nav_visits", icon: CalendarCheck2 },
];

export function AppShell({
  children,
  userEmail,
  agents = [],
}: {
  children: React.ReactNode;
  userEmail?: string | null;
  agents?: Agent[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const [newLeadOpen, setNewLeadOpen] = React.useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function toggleLang() {
    setLang(lang === "en" ? "hi" : "en");
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <RealtimeLeadListener />

      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:bg-card/85 md:backdrop-blur-md">
        <div className="flex h-16 items-center justify-between border-b px-4">
          <Link href="/today" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight">
                PropFlow CRM
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {t("brandSubtitle")}
              </p>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleLang}
            className="h-7 px-2 text-xs font-semibold"
            title="Switch English / Hindi"
          >
            {lang === "en" ? "हिं" : "EN"}
          </Button>
        </div>

        <div className="space-y-2 p-3">
          <Button
            className="w-full justify-start gap-2 bg-gradient-to-r from-indigo-600 to-indigo-500 shadow-sm hover:from-indigo-700 hover:to-indigo-600"
            onClick={() => setNewLeadOpen(true)}
          >
            <Plus className="h-4 w-4" />
            {t("quickAddLead")}
          </Button>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            onOpenNewLead={() => setNewLeadOpen(true)}
          />
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-1">
          {NAV_SECTIONS.map((section) => (
            <div key={section.sectionKey} className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t(section.sectionKey)}
              </p>
              {section.items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                      active
                        ? "bg-indigo-50 text-indigo-700 shadow-sm dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t(item.labelKey)}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t p-3">
          <div className="mb-2 flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">
                {userEmail || "CRM Agent"}
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                {t("realtimeActive")}
              </div>
            </div>
            <ThemeToggle />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            {t("signOut")}
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur-md md:hidden">
        <Link href="/today" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold leading-none">PropFlow CRM</p>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
              ● {t("realtimeActive")}
            </span>
          </div>
        </Link>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setPaletteOpen(true)}
            aria-label="Search leads"
            title="Search leads"
          >
            <Search className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1 px-2.5 text-xs"
            onClick={() => setNewLeadOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Lead
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs font-semibold"
            onClick={toggleLang}
            title="Switch EN / HI"
          >
            <Languages className="mr-1 h-3.5 w-3.5" />
            {lang === "en" ? "हिं" : "EN"}
          </Button>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="md:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 md:py-6 md:pb-8">
          {children}
        </div>
      </main>

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileMoreOpen(false)}
          />
          <div className="relative z-10 rounded-t-2xl border-t bg-card p-4 pb-8 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">{t("more")}</p>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="rounded-lg p-1 text-muted-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { href: "/dashboard", labelKey: "nav_dashboard" as const, icon: LayoutDashboard },
                { href: "/agents", labelKey: "nav_agents" as const, icon: UserCheck },
                { href: "/deals", labelKey: "nav_deals" as const, icon: BadgeIndianRupee },
                { href: "/tools", labelKey: "nav_tools" as const, icon: Calculator },
                { href: "/leaderboard", labelKey: "nav_leaderboard" as const, icon: Trophy },
                { href: "/import", labelKey: "nav_import" as const, icon: FileSpreadsheet },
                { href: "/meta", labelKey: "nav_meta" as const, icon: Megaphone },
                { href: "/settings", labelKey: "nav_settings" as const, icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMoreOpen(false)}
                    className="flex flex-col items-center gap-1.5 rounded-xl border bg-muted/30 p-3 text-center text-xs font-medium hover:bg-accent"
                  >
                    <Icon className="h-4 w-4 text-indigo-600" />
                    <span>{t(item.labelKey)}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={handleSignOut}
                className="flex flex-col items-center gap-1.5 rounded-xl border bg-muted/30 p-3 text-center text-xs font-medium text-destructive"
              >
                <LogOut className="h-4 w-4" />
                <span>{t("signOut")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-card/95 backdrop-blur-md md:hidden">
        {MOBILE_PRIMARY_NAV.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors",
                active
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("h-4 w-4", active && "scale-110")} />
              <span className="truncate">{t(item.labelKey)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium text-muted-foreground hover:text-foreground"
        >
          <Menu className="h-4 w-4" />
          <span>{t("more")}</span>
        </button>
      </nav>

      <NewLeadDialog
        open={newLeadOpen}
        onOpenChange={setNewLeadOpen}
        agents={agents}
      />
    </div>
  );
}
