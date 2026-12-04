"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BadgeIndianRupee,
  Building2,
  Calculator,
  CalendarCheck2,
  FileSpreadsheet,
  Kanban,
  Keyboard,
  LayoutDashboard,
  Megaphone,
  Plus,
  Search,
  Settings,
  Sun,
  Trophy,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Lead } from "@/types/database";

interface CommandPaletteProps {
  onOpenNewLead: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

const ROUTES = [
  { href: "/today", label: "Today's Digest", shortcut: "G T", icon: Sun },
  { href: "/dashboard", label: "Dashboard", shortcut: "G D", icon: LayoutDashboard },
  { href: "/leads", label: "Leads Directory", shortcut: "G L", icon: Users },
  { href: "/pipeline", label: "Kanban Pipeline", shortcut: "G P", icon: Kanban },
  { href: "/inventory", label: "Project Inventory", shortcut: "G I", icon: Building2 },
  { href: "/visits", label: "Site Visits", shortcut: "G V", icon: CalendarCheck2 },
  { href: "/deals", label: "Deals & Commissions", shortcut: "G C", icon: BadgeIndianRupee },
  { href: "/tools", label: "Real Estate Calculators", shortcut: "G K", icon: Calculator },
  { href: "/agents", label: "Sales Agents & Activity", shortcut: "G A", icon: UserCheck },
  { href: "/leaderboard", label: "Agent Leaderboard", shortcut: "G B", icon: Trophy },
  { href: "/import", label: "Import Excel / CSV", shortcut: "", icon: FileSpreadsheet },
  { href: "/meta", label: "Meta Ads & ROI", shortcut: "G M", icon: Megaphone },
  { href: "/settings", label: "CRM Settings", shortcut: "G S", icon: Settings },
];

export function CommandPalette({
  onOpenNewLead,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: CommandPaletteProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = React.useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const value = typeof next === "function" ? next(open) : next;
      if (onOpenChange) onOpenChange(value);
      else setInternalOpen(value);
    },
    [open, onOpenChange]
  );

  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [leads, setLeads] = React.useState<
    Pick<Lead, "id" | "name" | "phone" | "project_interest" | "status">[]
  >([]);
  const gPressedRef = React.useRef<number>(0);

  // Global keyboard shortcuts
  React.useEffect(() => {
    function isTypingTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target.isContentEditable
      );
    }

    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key.toLowerCase() === "n" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onOpenNewLead();
        return;
      }

      const now = Date.now();
      if (e.key.toLowerCase() === "g" && !e.ctrlKey && !e.metaKey) {
        gPressedRef.current = now;
        return;
      }

      if (now - gPressedRef.current < 900) {
        const k = e.key.toLowerCase();
        const routeMap: Record<string, string> = {
          t: "/today",
          d: "/dashboard",
          l: "/leads",
          p: "/pipeline",
          i: "/inventory",
          v: "/visits",
          c: "/deals",
          k: "/tools",
          a: "/agents",
          b: "/leaderboard",
          m: "/meta",
          s: "/settings",
        };
        if (routeMap[k]) {
          e.preventDefault();
          gPressedRef.current = 0;
          router.push(routeMap[k]);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, onOpenNewLead, setOpen]);

  // Search leads live when palette opens or query changes
  React.useEffect(() => {
    if (!open || !isSupabaseConfigured()) return;
    let cancelled = false;

    async function loadLeads() {
      const supabase = createClient();
      let q = supabase
        .from("leads")
        .select("id, name, phone, project_interest, status")
        .order("updated_at", { ascending: false })
        .limit(8);

      const trimmed = query.trim();
      if (trimmed) {
        q = q.or(
          `name.ilike.%${trimmed}%,phone.ilike.%${trimmed}%,project_interest.ilike.%${trimmed}%`
        );
      }

      const { data } = await q;
      if (!cancelled && data) {
        setLeads(
          data as Pick<
            Lead,
            "id" | "name" | "phone" | "project_interest" | "status"
          >[]
        );
      }
    }
    loadLeads();
    return () => {
      cancelled = true;
    };
  }, [open, query]);

  const filteredRoutes = ROUTES.filter((r) =>
    r.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <>
      {!hideTrigger && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between rounded-xl border bg-background/80 px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-indigo-400 hover:text-foreground"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            Search leads...
          </span>
          <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
            Ctrl K
          </kbd>
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          onClose={() => setOpen(false)}
          className="max-w-xl overflow-hidden p-0"
        >
          <div className="flex items-center border-b px-3 py-2.5 pr-11">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              autoFocus
              placeholder="Search leads by name, phone, project, or page..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 border-0 px-0 shadow-none focus-visible:ring-0"
            />
          </div>

          <div className="max-h-[62dvh] space-y-4 overflow-y-auto p-3">
            <div>
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick Actions
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenNewLead();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm hover:bg-accent"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Plus className="h-4 w-4 text-indigo-600" />
                  Add New Lead
                </span>
                <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                  N
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setShortcutsOpen(true);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm hover:bg-accent"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Keyboard className="h-4 w-4 text-muted-foreground" />
                  Keyboard Shortcuts
                </span>
                <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                  ?
                </kbd>
              </button>
            </div>

            {leads.length > 0 && (
              <div>
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Matching Leads
                </p>
                <div className="space-y-1">
                  {leads.map((lead) => (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => go(`/leads/${lead.id}`)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-accent"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <User className="h-4 w-4 shrink-0 text-indigo-600" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-foreground">
                            {lead.name}
                          </p>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            {lead.phone}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="secondary"
                        className="max-w-[140px] shrink-0 truncate rounded-md text-[10px]"
                      >
                        {lead.project_interest || lead.status}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredRoutes.length > 0 && (
              <div>
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Pages
                </p>
                <div className="space-y-1">
                  {filteredRoutes.map((r) => {
                    const Icon = r.icon;
                    return (
                      <button
                        key={r.href}
                        type="button"
                        onClick={() => go(r.href)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm hover:bg-accent"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span>{r.label}</span>
                        </span>
                        {r.shortcut && (
                          <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                            {r.shortcut}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent onClose={() => setShortcutsOpen(false)} className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Keyboard className="h-5 w-5 text-indigo-600" />
              Keyboard Shortcuts
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-xs">
            {[
              ["Ctrl+K / Cmd+K", "Open Command Palette"],
              ["N", "Quick Add New Lead"],
              ["?", "Toggle this Shortcuts modal"],
              ["G then T", "Go to Today's Digest"],
              ["G then D", "Go to Dashboard"],
              ["G then L", "Go to Leads Directory"],
              ["G then P", "Go to Pipeline Board"],
              ["G then I", "Go to Inventory"],
              ["G then V", "Go to Site Visits"],
              ["G then C", "Go to Deals & Commissions"],
              ["G then K", "Go to Calculators (/tools)"],
              ["G then B", "Go to Agent Leaderboard"],
              ["G then M", "Go to Meta Ads & ROI"],
            ].map(([keys, desc]) => (
              <div
                key={keys}
                className="flex items-center justify-between border-b py-1.5 last:border-0"
              >
                <span className="text-muted-foreground">{desc}</span>
                <kbd className="rounded border bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold">
                  {keys}
                </kbd>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
