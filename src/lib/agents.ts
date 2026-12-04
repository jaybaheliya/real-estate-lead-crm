import { validateIndianPhone } from "./phone";
import type { Agent } from "@/types/database";

export interface AgentInput {
  name: string;
  phone: string;
  role: string;
  email?: string | null;
}

export interface ValidatedAgentData {
  name: string;
  phone: string;
  role: string;
  email: string | null;
}

export function validateAgentInput(input: AgentInput): {
  valid: boolean;
  data?: ValidatedAgentData;
  error?: string;
} {
  const name = input.name.trim();
  if (name.length < 2) {
    return { valid: false, error: "Agent name must be at least 2 characters." };
  }

  const phoneCheck = validateIndianPhone(input.phone);
  if (!phoneCheck.valid || !phoneCheck.normalized) {
    return {
      valid: false,
      error: phoneCheck.error || "Enter a valid Indian mobile number.",
    };
  }

  const email = input.email?.trim().toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: "Enter a valid email address." };
  }

  return {
    valid: true,
    data: {
      name,
      phone: phoneCheck.normalized,
      role: input.role.trim() || "Sales Executive",
      email,
    },
  };
}

export function findDuplicateAgent(
  agents: Pick<Agent, "id" | "phone" | "email">[],
  candidate: { phone: string; email: string | null },
  excludeId?: string
): string | null {
  for (const existing of agents) {
    if (excludeId && existing.id === excludeId) continue;
    if (existing.phone === candidate.phone) {
      return `An agent with mobile ${candidate.phone} already exists.`;
    }
    if (
      candidate.email &&
      existing.email &&
      existing.email.toLowerCase() === candidate.email.toLowerCase()
    ) {
      return `An agent with email ${candidate.email} already exists.`;
    }
  }
  return null;
}
