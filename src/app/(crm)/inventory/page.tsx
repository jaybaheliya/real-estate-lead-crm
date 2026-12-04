import { createClient } from "@/lib/supabase/server";
import { InventoryClient } from "@/components/inventory/inventory-client";
import type { Project, Tower, UnitWithRelations } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const supabase = createClient();

  const [projectsRes, towersRes, unitsRes] = await Promise.all([
    supabase.from("projects").select("*").order("name"),
    supabase.from("towers").select("*").order("name"),
    supabase
      .from("units")
      .select(
        "*, project:projects(id, name, slug, location), tower:towers(id, name, total_floors)"
      )
      .order("floor", { ascending: false }),
  ]);

  return (
    <InventoryClient
      initialProjects={(projectsRes.data as Project[]) ?? []}
      initialTowers={(towersRes.data as Tower[]) ?? []}
      initialUnits={(unitsRes.data as UnitWithRelations[]) ?? []}
    />
  );
}
