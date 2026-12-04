"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  FileSpreadsheet,
  Kanban,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { RealtimeLeadListener } from "@/components/realtime-lead-listener";
import { NewLeadDialog } from "@/components/new-lead-dialog";
import { createClient } from "@/lib/supabase/client";
import type { Agent } from "@/types/database";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/leads", label: "Leads", shortLabel: "Leads", icon: Users },
  { href: "/pipeline", label: "Pipeline", shortLabel: "Pipeline", icon: Kanban },
  { href: "/import", label: "Import", shortLabel: "Import", icon: FileSpreadsheet },
  { href: "/meta", label: "Meta Ads", shortLabel: "Meta", icon: Megaphone },
  { href: "/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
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
  const [newLeadOpen, setNewLeadOpen] = React.useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-background">
      <RealtimeLeadListener />

      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:bg-card/80 md:backdrop-blur-md">
        <div className="flex h-16 items-center gap-3 border-b px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight">PropFlow CRM</p>
            <p className="truncate text-[11px] text-muted-foreground">
              Real Estate Lead Desk
            </p>
          </div>
        </div>

        <div className="p-3">
          <Button
            className="w-full justify-start gap-2 bg-gradient-to-r from-indigo-600 to-indigo-500 shadow-sm hover:from-indigo-700 hover:to-indigo-600"
            onClick={() => setNewLeadOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Quick Add Lead
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-1">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-indigo-50 text-indigo-700 shadow-sm dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t p-3">
          <div className="mb-2 flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">
                {userEmail || "CRM Agent"}
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Realtime Active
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
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur-md md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold leading-none">PropFlow CRM</p>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
              ● Live Sync
            </span>
          </div>
        </Link>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            className="h-8 gap-1 px-2.5 text-xs"
            onClick={() => setNewLeadOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Lead
          </Button>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="md:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 md:py-6 md:pb-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-card/95 backdrop-blur-md md:hidden">
        {NAV_ITEMS.map((item) => {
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
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      <NewLeadDialog
        open={newLeadOpen}
        onOpenChange={setNewLeadOpen}
        agents={agents}
      />
    </div>
  );
}
