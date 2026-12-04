import { createClient } from "@/lib/supabase/server";
import { EnquiryFormClient } from "@/components/enquiry/enquiry-form-client";
import type { Project, Unit } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PublicProjectEnquiryPage({
  params,
}: {
  params: { "project-slug": string };
}) {
  const slug = params["project-slug"];
  const supabase = createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  const resolvedProject: Project = (project as Project | null) ?? {
    id: "fallback",
    name: slug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" "),
    slug,
    location: "Mumbai Metropolitan Region",
    rera_number: null,
    possession_date: "Dec 2027",
    description: null,
    amenities: [
      "Clubhouse & Infinity Pool",
      "EV Charging Bays",
      "24x7 Multi-Tier Security",
      "Landscaped Sky Deck",
    ],
    created_at: new Date().toISOString(),
  };

  let units: Pick<Unit, "bhk" | "price" | "carpet_area" | "status">[] = [];
  if (project) {
    const { data: unitsData } = await supabase
      .from("units")
      .select("bhk, price, carpet_area, status")
      .eq("project_id", project.id);
    units =
      (unitsData as Pick<Unit, "bhk" | "price" | "carpet_area" | "status">[]) ??
      [];
  }

  return <EnquiryFormClient project={resolvedProject} units={units} />;
}
