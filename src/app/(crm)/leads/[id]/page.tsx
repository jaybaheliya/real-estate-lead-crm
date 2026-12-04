import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LeadDetailClient } from "@/components/leads/lead-detail-client";
import type {
  Activity,
  Agent,
  LeadDocument,
  LeadWithAgent,
  Project,
  UnitWithRelations,
  WhatsappTemplate,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createClient();

  const [
    leadRes,
    activitiesRes,
    agentsRes,
    templatesRes,
    projectsRes,
    unitsRes,
    docsRes,
  ] = await Promise.all([
    supabase
      .from("leads")
      .select("*, agent:agents(id, name, phone, role)")
      .eq("id", params.id)
      .single(),
    supabase
      .from("activities")
      .select("*")
      .eq("lead_id", params.id)
      .order("created_at", { ascending: false }),
    supabase.from("agents").select("*").eq("is_active", true).order("name"),
    supabase.from("whatsapp_templates").select("*").order("is_default", {
      ascending: false,
    }),
    supabase.from("projects").select("id, name, location").order("name"),
    supabase
      .from("units")
      .select(
        "*, project:projects(id, name, slug, location), tower:towers(id, name, total_floors)"
      )
      .order("price", { ascending: true }),
    supabase
      .from("lead_documents")
      .select("*")
      .eq("lead_id", params.id)
      .order("created_at", { ascending: false }),
  ]);

  if (leadRes.error || !leadRes.data) {
    notFound();
  }

  return (
    <LeadDetailClient
      initialLead={leadRes.data as LeadWithAgent}
      initialActivities={(activitiesRes.data as Activity[]) ?? []}
      agents={(agentsRes.data as Agent[]) ?? []}
      templates={(templatesRes.data as WhatsappTemplate[]) ?? []}
      projects={
        (projectsRes.data as Pick<Project, "id" | "name" | "location">[]) ?? []
      }
      units={(unitsRes.data as UnitWithRelations[]) ?? []}
      initialDocuments={(docsRes.data as LeadDocument[]) ?? []}
    />
  );
}
