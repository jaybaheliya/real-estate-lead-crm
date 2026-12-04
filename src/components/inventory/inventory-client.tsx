"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Building2,
  Compass,
  ExternalLink,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatINRCompact } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type {
  Project,
  Tower,
  UnitStatus,
  UnitWithRelations,
} from "@/types/database";

const UNIT_STATUS_STYLES: Record<
  UnitStatus,
  { card: string; badge: string; label: string }
> = {
  available: {
    card: "border-emerald-300 bg-emerald-50/70 hover:border-emerald-500 dark:border-emerald-800 dark:bg-emerald-950/35",
    badge:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
    label: "Available",
  },
  hold: {
    card: "border-amber-300 bg-amber-50/70 hover:border-amber-500 dark:border-amber-800 dark:bg-amber-950/35",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    label: "On Hold",
  },
  sold: {
    card: "border-slate-300 bg-slate-100/80 opacity-80 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800/50",
    badge: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
    label: "Sold",
  },
};

export function InventoryClient({
  initialProjects,
  initialTowers,
  initialUnits,
}: {
  initialProjects: Project[];
  initialTowers: Tower[];
  initialUnits: UnitWithRelations[];
}) {
  const router = useRouter();
  const [projects, setProjects] = React.useState(initialProjects);
  const [towers, setTowers] = React.useState(initialTowers);
  const [units, setUnits] = React.useState(initialUnits);

  const [projectFilter, setProjectFilter] = React.useState<string>(
    initialProjects[0]?.id || "all"
  );
  const [towerFilter, setTowerFilter] = React.useState("all");
  const [bhkFilter, setBhkFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");

  // Modals
  const [projectModal, setProjectModal] = React.useState(false);
  const [unitModal, setUnitModal] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Project form
  const [projName, setProjName] = React.useState("");
  const [projLocation, setProjLocation] = React.useState("");
  const [projRera, setProjRera] = React.useState("");
  const [projTowerName, setProjTowerName] = React.useState("Tower A");

  // Unit form
  const [uProjectId, setUProjectId] = React.useState(
    initialProjects[0]?.id || ""
  );
  const [uTowerId, setUTowerId] = React.useState(initialTowers[0]?.id || "");
  const [uNo, setUNo] = React.useState("");
  const [uFloor, setUFloor] = React.useState(1);
  const [uBhk, setUBhk] = React.useState("2 BHK");
  const [uCarpet, setUCarpet] = React.useState(780);
  const [uPrice, setUPrice] = React.useState(15000000);
  const [uFacing, setUFacing] = React.useState("East");

  React.useEffect(() => {
    setProjects(initialProjects);
    setTowers(initialTowers);
    setUnits(initialUnits);
  }, [initialProjects, initialTowers, initialUnits]);

  const filteredUnits = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (projectFilter !== "all" && u.project_id !== projectFilter) return false;
      if (towerFilter !== "all" && u.tower_id !== towerFilter) return false;
      if (bhkFilter !== "all" && u.bhk !== bhkFilter) return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (q) {
        const hay = [u.unit_no, u.bhk, u.facing, u.project?.name, u.tower?.name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [units, projectFilter, towerFilter, bhkFilter, statusFilter, search]);

  const counts = React.useMemo(() => {
    const total = filteredUnits.length;
    const available = filteredUnits.filter((u) => u.status === "available").length;
    const hold = filteredUnits.filter((u) => u.status === "hold").length;
    const sold = filteredUnits.filter((u) => u.status === "sold").length;
    return { total, available, hold, sold };
  }, [filteredUnits]);

  const groupedByTower = React.useMemo(() => {
    const map = new Map<
      string,
      {
        towerId: string;
        towerName: string;
        projectName: string;
        projectSlug: string;
        floors: Map<number, UnitWithRelations[]>;
      }
    >();

    for (const u of filteredUnits) {
      const tId = u.tower_id;
      if (!map.has(tId)) {
        map.set(tId, {
          towerId: tId,
          towerName: u.tower?.name || "Tower",
          projectName: u.project?.name || "Project",
          projectSlug: u.project?.slug || "",
          floors: new Map(),
        });
      }
      const bucket = map.get(tId)!;
      if (!bucket.floors.has(u.floor)) {
        bucket.floors.set(u.floor, []);
      }
      bucket.floors.get(u.floor)!.push(u);
    }

    return Array.from(map.values()).map((t) => ({
      ...t,
      sortedFloors: Array.from(t.floors.entries()).sort((a, b) => b[0] - a[0]),
    }));
  }, [filteredUnits]);

  const selectedProject = projects.find((p) => p.id === projectFilter);
  const projectTowers = towers.filter(
    (t) => projectFilter === "all" || t.project_id === projectFilter
  );

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projName.trim() || !projLocation.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const slug = projName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

      const { data: proj, error } = await supabase
        .from("projects")
        .insert({
          name: projName.trim(),
          slug,
          location: projLocation.trim(),
          rera_number: projRera.trim() || null,
        })
        .select("*")
        .single();

      if (error) {
        toast.error(error.message);
        return;
      }

      if (proj && projTowerName.trim()) {
        await supabase.from("towers").insert({
          project_id: proj.id,
          name: projTowerName.trim(),
          total_floors: 25,
        });
      }

      toast.success(`Project "${projName}" created`);
      setProjName("");
      setProjLocation("");
      setProjRera("");
      setProjectModal(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!uProjectId || !uTowerId || !uNo.trim()) {
      toast.error("Select project, tower, and enter unit number.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("units").insert({
        project_id: uProjectId,
        tower_id: uTowerId,
        unit_no: uNo.trim(),
        floor: uFloor,
        bhk: uBhk,
        carpet_area: uCarpet,
        builtup_area: Math.round(uCarpet * 1.15),
        super_builtup_area: Math.round(uCarpet * 1.3),
        price: uPrice,
        facing: uFacing,
        status: "available",
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(`Added unit ${uNo}`);
      setUNo("");
      setUnitModal(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Project & Unit Inventory
          </h1>
          <p className="text-sm text-muted-foreground">
            Interactive floor-wise stacking plan with live availability status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedProject && (
            <Link
              href={`/enquiry/${selectedProject.slug}`}
              target="_blank"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-medium hover:bg-accent"
            >
              <ExternalLink className="h-3.5 w-3.5 text-indigo-600" />
              Public Enquiry Page
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setProjectModal(true)}
          >
            <Plus className="h-4 w-4" />
            Project
          </Button>
          <Button
            size="sm"
            onClick={() => setUnitModal(true)}
            disabled={projects.length === 0 || towers.length === 0}
          >
            <Plus className="h-4 w-4" />
            Add Unit
          </Button>
        </div>
      </div>

      {/* KPI Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Matching Units</p>
          <p className="mt-1 text-2xl font-bold">{counts.total}</p>
        </Card>
        <Card className="border-emerald-200/70 p-4 dark:border-emerald-900/50">
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            Available
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {counts.available}
          </p>
        </Card>
        <Card className="border-amber-200/70 p-4 dark:border-amber-900/50">
          <p className="text-xs text-amber-600 dark:text-amber-400">On Hold</p>
          <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
            {counts.hold}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Sold</p>
          <p className="mt-1 text-2xl font-bold text-slate-500">
            {counts.sold}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-3 sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search unit #, facing..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setTowerFilter("all");
            }}
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.location})
              </option>
            ))}
          </Select>
          <Select
            value={towerFilter}
            onChange={(e) => setTowerFilter(e.target.value)}
          >
            <option value="all">All Towers</option>
            {projectTowers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <Select
            value={bhkFilter}
            onChange={(e) => setBhkFilter(e.target.value)}
          >
            <option value="all">All BHK</option>
            <option value="1 BHK">1 BHK</option>
            <option value="2 BHK">2 BHK</option>
            <option value="3 BHK">3 BHK</option>
            <option value="4 BHK">4 BHK</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="available">Available</option>
            <option value="hold">On Hold</option>
            <option value="sold">Sold</option>
          </Select>
        </div>
      </Card>

      {/* Stacking Grid */}
      {groupedByTower.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No inventory units found"
          description="Create a project and add units, or adjust your filters."
          action={
            <Button onClick={() => setProjectModal(true)}>
              <Plus className="h-4 w-4" />
              Create Project
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {groupedByTower.map((tower) => (
            <Card key={tower.towerId}>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">
                    {tower.projectName} — {tower.towerName}
                  </CardTitle>
                  <CardDescription>
                    Click any unit to update status or share quotation
                  </CardDescription>
                </div>
                {tower.projectSlug && (
                  <Link
                    href={`/enquiry/${tower.projectSlug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Enquiry Link <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {tower.sortedFloors.map(([floorNum, floorUnits]) => (
                  <div
                    key={floorNum}
                    className="flex flex-col gap-2 rounded-xl border bg-muted/20 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="w-20 shrink-0">
                      <Badge variant="outline" className="font-mono text-xs">
                        Floor {floorNum}
                      </Badge>
                    </div>
                    <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                      {floorUnits
                        .sort((a, b) => a.unit_no.localeCompare(b.unit_no))
                        .map((unit) => {
                          const st = UNIT_STATUS_STYLES[unit.status];
                          return (
                            <Link
                              key={unit.id}
                              href={`/inventory/${unit.id}`}
                              className={cn(
                                "block rounded-xl border p-3 transition-all hover:shadow-md",
                                st.card
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-bold">
                                  {unit.unit_no}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                    st.badge
                                  )}
                                >
                                  {st.label}
                                </span>
                              </div>
                              <p className="mt-1 text-xs font-medium">
                                {unit.bhk} • {unit.carpet_area} sq.ft
                              </p>
                              <div className="mt-1.5 flex items-center justify-between text-xs">
                                <span className="font-bold">
                                  {formatINRCompact(unit.price)}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                  <Compass className="h-3 w-3" />
                                  {unit.facing}
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Project Modal */}
      <Dialog open={projectModal} onOpenChange={setProjectModal}>
        <DialogContent onClose={() => setProjectModal(false)}>
          <DialogHeader>
            <DialogTitle>Add New Real Estate Project</DialogTitle>
            <DialogDescription>
              Automatically creates an initial tower and public enquiry URL.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateProject} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Project Name *</Label>
              <Input
                placeholder="e.g., Lodha Park Trump Tower"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Location *</Label>
              <Input
                placeholder="e.g., Worli, Mumbai"
                value={projLocation}
                onChange={(e) => setProjLocation(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>RERA Number</Label>
                <Input
                  placeholder="P51900001234"
                  value={projRera}
                  onChange={(e) => setProjRera(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>First Tower Name</Label>
                <Input
                  value={projTowerName}
                  onChange={(e) => setProjTowerName(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setProjectModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Project
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Unit Modal */}
      <Dialog open={unitModal} onOpenChange={setUnitModal}>
        <DialogContent onClose={() => setUnitModal(false)}>
          <DialogHeader>
            <DialogTitle>Add Inventory Unit</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateUnit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Project</Label>
                <Select
                  value={uProjectId}
                  onChange={(e) => {
                    setUProjectId(e.target.value);
                    const firstT = towers.find(
                      (t) => t.project_id === e.target.value
                    );
                    if (firstT) setUTowerId(firstT.id);
                  }}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tower</Label>
                <Select
                  value={uTowerId}
                  onChange={(e) => setUTowerId(e.target.value)}
                >
                  {towers
                    .filter((t) => t.project_id === uProjectId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label>Unit No *</Label>
                <Input
                  placeholder="A-1201"
                  value={uNo}
                  onChange={(e) => setUNo(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Floor</Label>
                <Input
                  type="number"
                  min={1}
                  value={uFloor}
                  onChange={(e) => setUFloor(Number(e.target.value) || 1)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>BHK</Label>
                <Select value={uBhk} onChange={(e) => setUBhk(e.target.value)}>
                  <option value="1 BHK">1 BHK</option>
                  <option value="2 BHK">2 BHK</option>
                  <option value="3 BHK">3 BHK</option>
                  <option value="4 BHK">4 BHK</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label>Carpet (sq.ft)</Label>
                <Input
                  type="number"
                  value={uCarpet}
                  onChange={(e) => setUCarpet(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Price (₹)</Label>
                <Input
                  type="number"
                  value={uPrice}
                  onChange={(e) => setUPrice(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Facing</Label>
                <Input
                  value={uFacing}
                  onChange={(e) => setUFacing(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setUnitModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Unit
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
