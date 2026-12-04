"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Star,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { formatIndianPhoneDisplay } from "@/lib/phone";
import { findDuplicateAgent, validateAgentInput } from "@/lib/agents";
import type { Agent, WhatsappTemplate } from "@/types/database";

export function SettingsClient({
  initialAgents,
  initialTemplates,
}: {
  initialAgents: Agent[];
  initialTemplates: WhatsappTemplate[];
}) {
  const router = useRouter();
  const [agents, setAgents] = React.useState<Agent[]>(initialAgents);
  const [templates, setTemplates] =
    React.useState<WhatsappTemplate[]>(initialTemplates);

  // Agent form
  const [agentName, setAgentName] = React.useState("");
  const [agentPhone, setAgentPhone] = React.useState("");
  const [agentRole, setAgentRole] = React.useState("Sales Executive");
  const [agentEmail, setAgentEmail] = React.useState("");
  const [savingAgent, setSavingAgent] = React.useState(false);

  // Edit agent modal
  const [editingAgent, setEditingAgent] = React.useState<Agent | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editPhone, setEditPhone] = React.useState("");
  const [editRole, setEditRole] = React.useState("Sales Executive");
  const [editEmail, setEditEmail] = React.useState("");

  // Template form
  const [tplName, setTplName] = React.useState("");
  const [tplCategory, setTplCategory] = React.useState("Follow-up");
  const [tplMessage, setTplMessage] = React.useState("");
  const [savingTpl, setSavingTpl] = React.useState(false);

  React.useEffect(() => {
    setAgents(initialAgents);
    setTemplates(initialTemplates);
  }, [initialAgents, initialTemplates]);

  async function handleAddAgent(e: React.FormEvent) {
    e.preventDefault();
    const check = validateAgentInput({
      name: agentName,
      phone: agentPhone,
      role: agentRole,
      email: agentEmail || null,
    });
    if (!check.valid || !check.data) {
      toast.error(check.error || "Invalid agent details.");
      return;
    }

    const dup = findDuplicateAgent(agents, {
      phone: check.data.phone,
      email: check.data.email,
    });
    if (dup) {
      toast.error(dup);
      return;
    }

    setSavingAgent(true);
    try {
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.data),
      });
      const json = await res.json();
      if (!res.ok || !json.agent) {
        toast.error(json.error || "Failed to add agent");
        return;
      }

      setAgents((prev) => [...prev, json.agent as Agent]);
      setAgentName("");
      setAgentPhone("");
      setAgentEmail("");
      toast.success("Unique agent created and saved");
      router.refresh();
    } finally {
      setSavingAgent(false);
    }
  }

  function openEditAgent(agent: Agent) {
    setEditingAgent(agent);
    setEditName(agent.name);
    setEditPhone(agent.phone);
    setEditRole(agent.role);
    setEditEmail(agent.email || "");
  }

  async function handleUpdateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAgent) return;
    const check = validateAgentInput({
      name: editName,
      phone: editPhone,
      role: editRole,
      email: editEmail || null,
    });
    if (!check.valid || !check.data) {
      toast.error(check.error || "Invalid agent details.");
      return;
    }
    const dup = findDuplicateAgent(
      agents,
      { phone: check.data.phone, email: check.data.email },
      editingAgent.id
    );
    if (dup) {
      toast.error(dup);
      return;
    }

    setSavingAgent(true);
    try {
      const res = await fetch("/api/agents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingAgent.id, ...check.data }),
      });
      const json = await res.json();
      if (!res.ok || !json.agent) {
        toast.error(json.error || "Failed to update agent");
        return;
      }
      setAgents((prev) =>
        prev.map((a) =>
          a.id === editingAgent.id ? (json.agent as Agent) : a
        )
      );
      setEditingAgent(null);
      toast.success("Agent details saved");
      router.refresh();
    } finally {
      setSavingAgent(false);
    }
  }

  async function handleToggleAgentActive(agent: Agent) {
    const supabase = createClient();
    const { error } = await supabase
      .from("agents")
      .update({ is_active: !agent.is_active })
      .eq("id", agent.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setAgents((prev) =>
      prev.map((a) =>
        a.id === agent.id ? { ...a, is_active: !a.is_active } : a
      )
    );
    router.refresh();
  }

  async function handleDeleteAgent(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("agents").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setAgents((prev) => prev.filter((a) => a.id !== id));
    toast.success("Agent removed");
    router.refresh();
  }

  async function handleAddTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!tplName.trim() || !tplMessage.trim()) return;
    setSavingTpl(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("whatsapp_templates")
        .insert({
          name: tplName.trim(),
          category: tplCategory,
          message: tplMessage.trim(),
          is_default: templates.length === 0,
        })
        .select("*")
        .single();

      if (error) {
        toast.error(error.message);
        return;
      }

      setTemplates((prev) => [...prev, data as WhatsappTemplate]);
      setTplName("");
      setTplMessage("");
      toast.success("WhatsApp template saved");
      router.refresh();
    } finally {
      setSavingTpl(false);
    }
  }

  async function handleSetDefaultTemplate(id: string) {
    const supabase = createClient();
    await supabase
      .from("whatsapp_templates")
      .update({ is_default: false })
      .neq("id", id);
    const { error } = await supabase
      .from("whatsapp_templates")
      .update({ is_default: true })
      .eq("id", id);

    if (error) {
      toast.error(error.message);
      return;
    }

    setTemplates((prev) =>
      prev.map((t) => ({ ...t, is_default: t.id === id }))
    );
    toast.success("Default WhatsApp template updated");
    router.refresh();
  }

  async function handleDeleteTemplate(id: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("whatsapp_templates")
      .delete()
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    toast.success("Template deleted");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">CRM Settings</h1>
          <p className="text-sm text-muted-foreground">
            Manage your sales agents, WhatsApp templates, and full CRM Excel exports.
          </p>
        </div>
      </div>

      {/* Data Backup & Full Excel Export */}
      <Card className="border-emerald-200/70 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Export CRM Data to Excel (.xlsx)
          </CardTitle>
          <CardDescription>
            Download all leads or a multi-sheet Excel workbook containing Leads,
            Activities, Agents, Meta Campaign Stats, and WhatsApp Templates.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
          <a
            href="/api/export?scope=all"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Export Full CRM Workbook (.xlsx)
          </a>
          <a
            href="/api/export?scope=leads"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <FileSpreadsheet className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Export All Leads (.xlsx)
          </a>
        </CardContent>
      </Card>

      {/* Sales Agents */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-indigo-600" />
              Add Sales Agent
            </CardTitle>
            <CardDescription>
              Assign leads to team members in Leads & Pipeline views.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddAgent} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="agent-name">Name *</Label>
                <Input
                  id="agent-name"
                  placeholder="e.g., Rohan Mehta"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agent-phone">Indian Mobile *</Label>
                <Input
                  id="agent-phone"
                  placeholder="e.g., 9820123456"
                  value={agentPhone}
                  onChange={(e) => setAgentPhone(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agent-role">Role</Label>
                <Select
                  id="agent-role"
                  value={agentRole}
                  onChange={(e) => setAgentRole(e.target.value)}
                >
                  <option value="Sales Executive">Sales Executive</option>
                  <option value="Senior Advisor">Senior Advisor</option>
                  <option value="Sales Manager">Sales Manager</option>
                  <option value="Site Visit Specialist">
                    Site Visit Specialist
                  </option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agent-email">Email (Optional)</Label>
                <Input
                  id="agent-email"
                  type="email"
                  placeholder="rohan@propflow.in"
                  value={agentEmail}
                  onChange={(e) => setAgentEmail(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={savingAgent}>
                {savingAgent && <Loader2 className="h-4 w-4 animate-spin" />}
                Add Agent
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-indigo-600" />
              Team Roster ({agents.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {agents.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No agents added yet. Add your first sales advisor on the left.
              </p>
            ) : (
              <div className="divide-y rounded-xl border">
                {agents.map((agent) => (
                  <div
                    key={agent.id}
                    className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{agent.name}</p>
                        <Badge variant="secondary">{agent.role}</Badge>
                        {!agent.is_active && (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">
                        {formatIndianPhoneDisplay(agent.phone)}
                        {agent.email ? ` • ${agent.email}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditAgent(agent)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleAgentActive(agent)}
                      >
                        {agent.is_active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteAgent(agent.id)}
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

      {/* WhatsApp Templates */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquarePlus className="h-4 w-4 text-emerald-600" />
              New WhatsApp Template
            </CardTitle>
            <CardDescription>
              Use placeholders: <code>{"{{name}}"}</code>,{" "}
              <code>{"{{project}}"}</code>, <code>{"{{bhk}}"}</code>,{" "}
              <code>{"{{location}}"}</code>, <code>{"{{agent}}"}</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddTemplate} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-name">Template Name *</Label>
                <Input
                  id="tpl-name"
                  placeholder="e.g., Festive Price Sheet"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-cat">Category</Label>
                <Select
                  id="tpl-cat"
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                >
                  <option value="New Lead">New Lead</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Site Visit">Site Visit</option>
                  <option value="Pricing">Pricing</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-msg">Message Body *</Label>
                <Textarea
                  id="tpl-msg"
                  rows={4}
                  placeholder="Hi {{name}}, sharing the floor plan for {{project}}..."
                  value={tplMessage}
                  onChange={(e) => setTplMessage(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={savingTpl}>
                {savingTpl && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Template
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              WhatsApp Message Templates ({templates.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {templates.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No templates created yet.
              </p>
            ) : (
              <div className="space-y-3">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-xl border bg-muted/20 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{tpl.name}</p>
                        <Badge variant="secondary">{tpl.category}</Badge>
                        {tpl.is_default && (
                          <Badge variant="success" className="gap-1">
                            <Star className="h-3 w-3 fill-current" />
                            Default
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {!tpl.is_default && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSetDefaultTemplate(tpl.id)}
                          >
                            Set Default
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteTemplate(tpl.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {tpl.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={editingAgent !== null}
        onOpenChange={(o) => {
          if (!o) setEditingAgent(null);
        }}
      >
        <DialogContent
          onClose={() => setEditingAgent(null)}
          className="max-w-md"
        >
          <DialogHeader>
            <DialogTitle>Edit Agent Details</DialogTitle>
            <DialogDescription>
              Mobile number and email must remain unique across your team.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateAgent} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Unique Indian Mobile *</Label>
              <Input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
              >
                <option value="Sales Executive">Sales Executive</option>
                <option value="Senior Advisor">Senior Advisor</option>
                <option value="Sales Manager">Sales Manager</option>
                <option value="Site Visit Specialist">
                  Site Visit Specialist
                </option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Email (Unique, Optional)</Label>
              <Input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingAgent(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingAgent}>
                {savingAgent && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
