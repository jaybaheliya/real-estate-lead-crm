import * as React from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Agent } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CrmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: agents } = await supabase
    .from("agents")
    .select("*")
    .eq("is_active", true)
    .order("name");

  return (
    <AppShell userEmail={user.email} agents={(agents as Agent[]) ?? []}>
      {children}
    </AppShell>
  );
}
