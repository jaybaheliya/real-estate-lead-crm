"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { Agent } from "@/types/database";

export function QuickCreateAgentDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (agent: Agent) => void;
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [role, setRole] = React.useState("Sales Executive");
  const [email, setEmail] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    setSaving(true);
    try {
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, role, email: email || null }),
      });
      const data = await res.json();
      if (!res.ok || !data.agent) {
        toast.error(data.error || "Could not create agent");
        return;
      }

      toast.success(`Agent "${data.agent.name}" saved & selected`);
      setName("");
      setPhone("");
      setRole("Sales Executive");
      setEmail("");
      onOpenChange(false);
      onCreated(data.agent as Agent);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-indigo-600" />
            Create Unique Sales Agent
          </DialogTitle>
          <DialogDescription>
            Validates unique +91 mobile number and email, saves to CRM, and
            assigns immediately.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Agent Name *</Label>
            <Input
              placeholder="e.g., Kabir Malhotra"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Unique Indian Mobile *</Label>
            <Input
              placeholder="e.g., 98201 55667"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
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
              placeholder="kabir@propflow.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save & Assign
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
