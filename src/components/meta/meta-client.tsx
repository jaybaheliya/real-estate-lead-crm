"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  Copy,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRelativeTime } from "@/lib/format";
import {
  buildMetaCampaignsWorkbook,
  downloadWorkbookInBrowser,
} from "@/lib/export-excel";
import { computeMetaCampaignRoi } from "@/lib/roi-and-leaderboard";
import type {
  Deal,
  Lead,
  MetaAccount,
  MetaCampaignStat,
  SiteVisit,
} from "@/types/database";

interface MetaClientProps {
  initialAccounts: MetaAccount[];
  initialStats: MetaCampaignStat[];
  leads?: Pick<Lead, "id" | "campaign_name" | "status">[];
  visits?: Pick<SiteVisit, "lead_id" | "status">[];
  deals?: Pick<Deal, "lead_id">[];
}

export function MetaClient({
  initialAccounts,
  initialStats,
  leads = [],
  visits = [],
  deals = [],
}: MetaClientProps) {
  const router = useRouter();
  const [accounts, setAccounts] = React.useState<MetaAccount[]>(initialAccounts);
  const [stats, setStats] = React.useState<MetaCampaignStat[]>(initialStats);
  const [name, setName] = React.useState("");
  const [pageId, setPageId] = React.useState("");
  const [adAccountId, setAdAccountId] = React.useState("");
  const [accessToken, setAccessToken] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [copiedWebhook, setCopiedWebhook] = React.useState(false);
  const [webhookUrl, setWebhookUrl] = React.useState("/api/meta/webhook");

  React.useEffect(() => {
    setAccounts(initialAccounts);
    setStats(initialStats);
  }, [initialAccounts, initialStats]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setWebhookUrl(`${window.location.origin}/api/meta/webhook`);
    }
  }, []);

  const roi = React.useMemo(
    () => computeMetaCampaignRoi({ stats, leads, visits, deals }),
    [stats, leads, visits, deals]
  );

  const campaignSummary = roi.rows.map((r) => ({
    campaign_id: r.campaignId,
    campaign_name: r.campaignName,
    spend: r.spend,
    leads: r.leads,
  }));

  const totalSpend = campaignSummary.reduce((sum, c) => sum + c.spend, 0);
  const totalLeads = campaignSummary.reduce((sum, c) => sum + c.leads, 0);
  const overallCpl = totalLeads > 0 ? Math.round(totalSpend / totalLeads) : null;

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/meta/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          page_id: pageId,
          ad_account_id: adAccountId,
          access_token: accessToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to connect Meta account");
        return;
      }

      toast.success("Meta Page & Ad Account connected securely");
      setName("");
      setPageId("");
      setAdAccountId("");
      setAccessToken("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount(id: string) {
    const res = await fetch(`/api/meta/accounts?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Failed to remove Meta account");
      return;
    }
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    toast.success("Meta account disconnected");
    router.refresh();
  }

  async function handleSyncNow(metaAccountId?: string) {
    setSyncing(true);
    try {
      const res = await fetch("/api/meta/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(metaAccountId ? { metaAccountId } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sync failed");
        return;
      }
      if (data.errors?.length > 0) {
        toast.warning(`Synced with warnings: ${data.errors.join("; ")}`);
      } else {
        toast.success(
          `Synced ${data.syncedRows} daily campaign records from Meta Marketing API`
        );
      }
      router.refresh();
    } finally {
      setSyncing(false);
    }
  }

  function copyWebhookUrl() {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    toast.success("Webhook URL copied");
    setTimeout(() => setCopiedWebhook(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Meta Lead Ads & Insights
          </h1>
          <p className="text-sm text-muted-foreground">
            Connect Facebook Pages for instant leadgen webhooks and pull 30-day
            Marketing API campaign spend.
          </p>
        </div>
        <Button
          onClick={() => handleSyncNow()}
          disabled={syncing || accounts.length === 0}
        >
          {syncing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Sync Now (Last 30d)
        </Button>
      </div>

      {/* Webhook Endpoint Card */}
      <Card className="border-indigo-200/70 bg-indigo-50/40 dark:border-indigo-900/50 dark:bg-indigo-950/20">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Meta Leadgen Webhook Callback URL
            </p>
            <p className="mt-1 truncate font-mono text-xs text-foreground">
              {webhookUrl}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Verify token is read from <code>META_WEBHOOK_VERIFY_TOKEN</code>{" "}
              in <code>.env.local</code>.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={copyWebhookUrl}
            className="shrink-0"
          >
            {copiedWebhook ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedWebhook ? "Copied" : "Copy URL"}
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Connect Meta Account Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-indigo-600" />
              Connect Meta Page
            </CardTitle>
            <CardDescription>
              Page tokens are encrypted with AES-256-GCM before storage.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConnect} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="meta-name">Account Label</Label>
                <Input
                  id="meta-name"
                  placeholder="e.g., PropFlow Mumbai Luxury"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meta-page-id">Facebook Page ID</Label>
                <Input
                  id="meta-page-id"
                  placeholder="e.g., 109283746501928"
                  value={pageId}
                  onChange={(e) => setPageId(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meta-ad-id">Ad Account ID</Label>
                <Input
                  id="meta-ad-id"
                  placeholder="e.g., act_1234567890"
                  value={adAccountId}
                  onChange={(e) => setAdAccountId(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meta-token">
                  Long-Lived Page / System User Token
                </Label>
                <Input
                  id="meta-token"
                  type="password"
                  placeholder="EAAG..."
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                Save & Encrypt Token
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Connected Accounts List */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Connected Meta Accounts ({accounts.length})
            </CardTitle>
            <CardDescription>
              Active pages subscribed to leadgen events and ad spend sync.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {accounts.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No Meta accounts connected"
                description="Enter your Facebook Page ID, Ad Account ID, and Page Access Token on the left to start syncing."
              />
            ) : (
              <div className="space-y-3">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{acc.name}</p>
                        <Badge variant="success">Connected</Badge>
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">
                        Page: {acc.page_id} • Ad Account: {acc.ad_account_id}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Token: <code>{acc.masked_token || "••••••••"}</code> •
                        Last sync:{" "}
                        {acc.last_synced_at
                          ? formatRelativeTime(acc.last_synced_at)
                          : "Never synced"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={syncing}
                        onClick={() => handleSyncNow(acc.id)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sync
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => handleDeleteAccount(acc.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Per-Campaign ROI Table */}
      <Card className="min-w-0">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Campaign ROI Funnel (Spend → Leads → Visits → Bookings)
            </CardTitle>
            <CardDescription>
              Cost per Lead, Cost per Site Visit, Cost per Booking & top/bottom
              performers.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              Total Spend: ₹{Math.round(totalSpend).toLocaleString("en-IN")}
            </Badge>
            <Badge variant="secondary">Total Leads: {totalLeads}</Badge>
            <Badge>
              Avg CPL: {overallCpl ? `₹${overallCpl.toLocaleString("en-IN")}` : "—"}
            </Badge>
            {campaignSummary.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const wb = buildMetaCampaignsWorkbook(campaignSummary);
                  downloadWorkbookInBrowser(
                    wb,
                    `propflow-meta-campaigns-${new Date()
                      .toISOString()
                      .slice(0, 10)}.xlsx`
                  );
                  toast.success("Exported Meta campaign report (.xlsx)");
                }}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Export Excel
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {(roi.bestCampaign || roi.worstCampaign) && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {roi.bestCampaign && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    🏆 Best Performing Campaign:
                  </span>{" "}
                  <strong className="text-foreground">{roi.bestCampaign}</strong>
                </div>
              )}
              {roi.worstCampaign && (
                <div className="rounded-xl border border-red-200 bg-red-50/60 p-3 text-xs dark:border-red-900/60 dark:bg-red-950/30">
                  <span className="font-semibold text-red-700 dark:text-red-300">
                    ⚠️ Highest Cost / Needs Attention:
                  </span>{" "}
                  <strong className="text-foreground">{roi.worstCampaign}</strong>
                </div>
              )}
            </div>
          )}

          {roi.rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No campaign stats synced yet. Click &quot;Sync Now&quot; after
              connecting a Meta account, or run the demo seed script.
            </p>
          ) : (
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead className="text-right">Spend</TableHead>
                    <TableHead className="text-right">Leads</TableHead>
                    <TableHead className="text-right">CPL</TableHead>
                    <TableHead className="text-right">Visits</TableHead>
                    <TableHead className="text-right">CPV</TableHead>
                    <TableHead className="text-right">Bookings</TableHead>
                    <TableHead className="text-right">CPB</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {roi.rows.map((c) => (
                    <TableRow
                      key={c.campaignId}
                      className={
                        c.rating === "best"
                          ? "bg-emerald-50/40 dark:bg-emerald-950/20"
                          : c.rating === "worst"
                          ? "bg-red-50/40 dark:bg-red-950/20"
                          : undefined
                      }
                    >
                      <TableCell className="font-medium">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{c.campaignName}</span>
                          {c.rating === "best" && (
                            <Badge variant="success" className="text-[10px]">
                              Best ROI
                            </Badge>
                          )}
                          {c.rating === "worst" && (
                            <Badge variant="destructive" className="text-[10px]">
                              Review
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        ₹{c.spend.toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {c.leads}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {c.cpl ? `₹${c.cpl.toLocaleString("en-IN")}` : "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {c.siteVisits}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {c.cpv ? `₹${c.cpv.toLocaleString("en-IN")}` : "—"}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                        {c.bookings}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="secondary">
                          {c.cpb ? `₹${c.cpb.toLocaleString("en-IN")}` : "—"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
