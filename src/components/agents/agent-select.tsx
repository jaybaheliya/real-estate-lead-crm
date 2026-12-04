"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { QuickCreateAgentDialog } from "@/components/agents/quick-create-agent-dialog";
import type { Agent } from "@/types/database";

interface AgentSelectProps {
  agents: Agent[];
  value: string;
  onChange: (agentId: string, createdAgent?: Agent) => void;
  id?: string;
  emptyLabel?: string;
  showRole?: boolean;
  className?: string;
  selectClassName?: string;
}

export function AgentSelect({
  agents,
  value,
  onChange,
  id,
  emptyLabel = "Unassigned",
  showRole = true,
  className,
  selectClassName,
}: AgentSelectProps) {
  const [localAgents, setLocalAgents] = React.useState<Agent[]>(agents);
  const [createOpen, setCreateOpen] = React.useState(false);

  React.useEffect(() => {
    setLocalAgents(agents);
  }, [agents]);

  return (
    <div className={`flex items-center gap-1.5 ${className || ""}`}>
      <div className="min-w-0 flex-1">
        <Select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={selectClassName}
        >
          <option value="">{emptyLabel}</option>
          {localAgents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
              {showRole ? ` (${a.role})` : ""}
            </option>
          ))}
        </Select>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9 shrink-0 px-2.5 text-xs"
        onClick={() => setCreateOpen(true)}
        title="Create & assign new unique agent"
      >
        <UserPlus className="h-3.5 w-3.5 text-indigo-600" />
        <span className="hidden sm:inline">New</span>
      </Button>

      <QuickCreateAgentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(agent) => {
          setLocalAgents((prev) =>
            prev.some((a) => a.id === agent.id) ? prev : [...prev, agent]
          );
          onChange(agent.id, agent);
        }}
      />
    </div>
  );
}
