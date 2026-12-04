import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { findDuplicateAgent, validateAgentInput } from "@/lib/agents";
import type { Agent } from "@/types/database";

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const check = validateAgentInput({
      name: String(body?.name || ""),
      phone: String(body?.phone || ""),
      role: String(body?.role || "Sales Executive"),
      email: body?.email ? String(body.email) : null,
    });

    if (!check.valid || !check.data) {
      return NextResponse.json(
        { error: check.error || "Invalid agent details" },
        { status: 400 }
      );
    }

    const { data: existingAgents, error: listErr } = await supabase
      .from("agents")
      .select("id, phone, email");

    if (listErr) {
      return NextResponse.json({ error: listErr.message }, { status: 500 });
    }

    const dupMsg = findDuplicateAgent(
      (existingAgents as Pick<Agent, "id" | "phone" | "email">[]) ?? [],
      { phone: check.data.phone, email: check.data.email }
    );

    if (dupMsg) {
      return NextResponse.json({ error: dupMsg }, { status: 409 });
    }

    const { data: created, error: insErr } = await supabase
      .from("agents")
      .insert({
        name: check.data.name,
        phone: check.data.phone,
        role: check.data.role,
        email: check.data.email,
        is_active: true,
      })
      .select("*")
      .single();

    if (insErr) {
      if (insErr.code === "23505") {
        return NextResponse.json(
          { error: "An agent with this mobile number or email already exists." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    return NextResponse.json({ agent: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create agent" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ error: "Missing agent id" }, { status: 400 });
    }

    const check = validateAgentInput({
      name: String(body?.name || ""),
      phone: String(body?.phone || ""),
      role: String(body?.role || "Sales Executive"),
      email: body?.email ? String(body.email) : null,
    });

    if (!check.valid || !check.data) {
      return NextResponse.json(
        { error: check.error || "Invalid agent details" },
        { status: 400 }
      );
    }

    const { data: existingAgents, error: listErr } = await supabase
      .from("agents")
      .select("id, phone, email");

    if (listErr) {
      return NextResponse.json({ error: listErr.message }, { status: 500 });
    }

    const dupMsg = findDuplicateAgent(
      (existingAgents as Pick<Agent, "id" | "phone" | "email">[]) ?? [],
      { phone: check.data.phone, email: check.data.email },
      id
    );

    if (dupMsg) {
      return NextResponse.json({ error: dupMsg }, { status: 409 });
    }

    const { data: updated, error: updErr } = await supabase
      .from("agents")
      .update({
        name: check.data.name,
        phone: check.data.phone,
        role: check.data.role,
        email: check.data.email,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) {
      if (updErr.code === "23505") {
        return NextResponse.json(
          { error: "An agent with this mobile number or email already exists." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    return NextResponse.json({ agent: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update agent" },
      { status: 500 }
    );
  }
}
