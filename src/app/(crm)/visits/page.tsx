import { createClient } from "@/lib/supabase/server";
import { VisitsClient } from "@/components/visits/visits-client";
import type {
  Agent,
  Lead,
  Project,
  SiteVisitWithDetails,
  Unit,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function VisitsPage() {
  const supabase = createClient();

  const [visitsRes, leadsRes, projectsRes, unitsRes, agentsRes] =
    await Promise.all([
      supabase
        .from("site_visits")
        .select(
          "*, lead:leads(id, name, phone, project_interest, bhk), project:projects(id, name, location), unit:units(id, unit_no, bhk, price), agent:agents(id, name, phone)"
        )
        .order("scheduled_at", { ascending: true }),
      supabase
        .from("leads")
        .select("id, name, phone, project_interest")
        .order("created_at", { ascending: false }),
      supabase.from("projects").select("id, name, location").order("name"),
      supabase
        .from("units")
        .select("id, project_id, unit_no, bhk, status")
        .order("unit_no"),
      supabase.from("agents").select("*").eq("is_active", true).order("name"),
    ]);

  return (
    <VisitsClient
      initialVisits={(visitsRes.data as SiteVisitWithDetails[]) ?? []}
      leads={
        (leadsRes.data as Pick<
          Lead,
          "id" | "name" | "phone" | "project_interest"
        >[]) ?? []
      }
      projects={
        (projectsRes.data as Pick<Project, "id" | "name" | "location">[]) ?? []
      }
      units={
        (unitsRes.data as Pick<
          Unit,
          "id" | "project_id" | "unit_no" | "bhk" | "status"
        >[]) ?? []
      }
      agents={(agentsRes.data as Agent[]) ?? []}
    />
  );
}
