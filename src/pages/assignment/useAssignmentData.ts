// pages/assignment/useAssignmentData.ts
import { useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../../supabaseClient";
import { getCachedResource } from "../shared/utils/resourceCache";
import {
  ASSIGNMENT_EQUIPMENT_CATEGORIES_CACHE_KEY,
  ASSIGNMENT_LOOKUP_TTL_MS,
  ASSIGNMENT_PROJECT_CAPS_CACHE_KEY,
  ASSIGNMENT_PROJECTS_CACHE_KEY,
} from "./assignmentCache";
import type {
  Employee,
  AssignmentInventorySection,
  EquipmentItem,
  MaterialAllocation,
  MaterialItem,
  Project,
  ProjectAssignmentRow,
  ProjectCaps,
} from "./types";
import { noteKey } from "./utils";
import { buildEquipmentLabel, normRole } from "./utils/assignmentHelpers";
import type { RoleCode } from "./components/AddEmployeeModalInline";

// OK: Stable equipment id resolver for inconsistent view shapes
function getEquipmentId(it: any): string {
  const v = it?.id ?? it?.equipment_id ?? it?.inventory_id ?? it?.equipmentId;
  return v == null ? "" : String(v).trim();
}

function normalizeProjectKey(raw: any): string {
  if (raw == null) return "unassigned";
  const s = String(raw).trim();
  return s ? s : "unassigned";
}

export function useAssignmentData() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectCaps, setProjectCaps] = useState<ProjectCaps>({});
  const [inventoryItems, setInventoryItems] = useState<EquipmentItem[]>([]);
  const [equipmentCategories, setEquipmentCategories] = useState<any[]>([]);
  const [assignmentSections, setAssignmentSections] = useState<
    AssignmentInventorySection[]
  >([]);
  const [materialItems, setMaterialItems] = useState<MaterialItem[]>([]);
  const [materialAllocations, setMaterialAllocations] = useState<
    MaterialAllocation[]
  >([]);
  const [projectAssignments, setProjectAssignments] = useState<
    ProjectAssignmentRow[]
  >([]);
  const [assignmentNotes, setAssignmentNotes] = useState<Record<string, string>>(
    {},
  );

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const empChannelRef = useRef<RealtimeChannel | null>(null);

  const projById = useMemo(() => {
    const m: Record<string, Project> = {};
    projects.forEach((p) => (m[String(p.id)] = p));
    return m;
  }, [projects]);

  const empById = useMemo(() => {
    const m: Record<string, Employee> = {};
    employees.forEach((e) => (m[String(e.id)] = e));
    return m;
  }, [employees]);

  const employeesAvailable = useMemo(
    () => employees.filter((e) => e.is_available !== false),
    [employees],
  );

  const employeeColumns = useMemo(() => {
    const map: Record<string, Employee[]> = { unassigned: [] };
    projects.forEach((p) => (map[String(p.id)] = []));

    for (const a of projectAssignments) {
      const emp = empById[String(a.employee_id)];
      if (!emp) continue;

      const pid = String(a.project_id);
      (map[pid] ||= []).push(emp);
    }
    return map;
  }, [projects, projectAssignments, empById]);

  // OK: IMPORTANT: normalize project_id keys so we never create "ghost columns"
  const inventoryColumns = useMemo(() => {
    const map: Record<string, Employee[]> = { unassigned: [] };

    // initialize all project columns
    for (const p of projects) {
      map[String(p.id)] = [];
    }

    for (const e of inventoryItems) {
      let col = normalizeProjectKey((e as any)?.project_id);

      // if equipment references a project that isn't in the projects list, fallback
      if (!(col in map)) col = "unassigned";

      (map[col] ||= []).push(e as unknown as Employee);
    }

    return map;
  }, [inventoryItems, projects]);

  const materialColumns = useMemo(() => {
    const materialById = new Map(materialItems.map((item) => [item.id, item]));
    const map: Record<string, any[]> = { unassigned: [] };
    for (const p of projects) map[String(p.id)] = [];

    for (const allocation of materialAllocations) {
      const material = materialById.get(String(allocation.material_id));
      if (!material) continue;
      const pid = normalizeProjectKey(allocation.project_id);
      if (!(pid in map)) continue;
      map[pid].push({
        ...material,
        id: material.id,
        full_name: material.unit
          ? `${material.name} - ${material.unit}`
          : material.name,
        role: null,
        quantity: allocation.quantity,
        project_id: pid,
      });
    }

    return map;
  }, [materialAllocations, materialItems, projects]);

  async function loadProjectAssignments() {
    const { data, error } = await supabase!
      .from("project_assignments")
      .select("employee_id, project_id, notes");

    if (error) throw error;

    const rows = (data ?? []) as ProjectAssignmentRow[];
    setProjectAssignments(rows);

    const map: Record<string, string> = {};
    for (const r of rows) {
      if (!r?.employee_id || !r?.project_id) continue;
      map[noteKey(String(r.project_id), String(r.employee_id))] = r.notes ?? "";
    }
    setAssignmentNotes(map);
  }

  async function loadCachedProjects() {
    return getCachedResource(
      ASSIGNMENT_PROJECTS_CACHE_KEY,
      ASSIGNMENT_LOOKUP_TTL_MS,
      async () => {
        const { data, error } = await supabase!
          .from("projects")
          .select("*")
          .eq("is_archived", false)
          .order("name");

        if (error) throw error;
        return (data ?? []) as Project[];
      },
    );
  }

  async function loadCachedProjectCaps() {
    return getCachedResource(
      ASSIGNMENT_PROJECT_CAPS_CACHE_KEY,
      ASSIGNMENT_LOOKUP_TTL_MS,
      async () => {
        const { data, error } = await supabase!
          .from("project_role_capacities")
          .select("*");

        if (error) throw error;
        return data ?? [];
      },
    );
  }

  async function loadCachedEquipmentCategories() {
    return getCachedResource(
      ASSIGNMENT_EQUIPMENT_CATEGORIES_CACHE_KEY,
      ASSIGNMENT_LOOKUP_TTL_MS,
      async () => {
        const { data, error } = await supabase!
          .from("equipment_categories")
          .select("*")
          .order("name");

        if (error) throw error;
        return data ?? [];
      },
    );
  }

  async function safeLoadData() {
    try {
      setLoading(true);
      setErrorMsg(null);

      const [
        projectsData,
        capsData,
        equipmentCategoriesData,
        employeesResult,
        equipmentResult,
        assignmentResult,
        assignmentSectionsResult,
        materialsResult,
        materialAllocationsResult,
      ] = await Promise.all([
        loadCachedProjects(),
        loadCachedProjectCaps(),
        loadCachedEquipmentCategories(),
        supabase!.from("v_employees").select("*").order("full_name"),
        supabase!.from("v_equipment_with_project").select("*"),
        supabase!
          .from("project_assignments")
          .select("employee_id, project_id, notes"),
        supabase!
          .from("assignment_inventory_sections")
          .select("*")
          .order("section_type")
          .order("sort_order", { nullsFirst: false })
          .order("name"),
        supabase!
          .from("assignment_materials")
          .select("id, section_id, name, unit, notes, is_available, quantity_on_hand")
          .eq("is_available", true)
          .order("name"),
        supabase!
          .from("assignment_material_allocations")
          .select("material_id, project_id, quantity"),
      ]);

      if (employeesResult.error) throw employeesResult.error;
      if (equipmentResult.error) throw equipmentResult.error;
      if (assignmentResult.error) throw assignmentResult.error;
      if (assignmentSectionsResult.error) throw assignmentSectionsResult.error;
      if (materialsResult.error) throw materialsResult.error;
      if (materialAllocationsResult.error) throw materialAllocationsResult.error;

      setProjects(projectsData);

      // employees
      const normalizedEmployees: Employee[] = ((employeesResult.data ?? []) as any[]).map(
        (e: any) => {
          const normalizedRole = normRole(
            e.primary_role ??
              e.role_code ??
              e.designation_raw ??
              e.role ??
              e.designation,
          );
          return {
            ...e,
            role: normalizedRole as any,
            role_code: normalizedRole as RoleCode,
            designation: (e.designation ?? e.role ?? null) as string | null,
            designation_raw: (e.designation_raw ?? null) as string | null,
            primary_role: (e.primary_role ?? null) as string | null,
            phone: (e.phone ?? null) as string | null,
            is_available: e.is_available ?? true,
          };
        },
      );
      setEmployees(normalizedEmployees);

      // OK: inventory: normalize id AND DEDUPE by id to prevent duplicate draggableIds in prod
      const dedup = new Map<string, EquipmentItem>();

      for (const raw of equipmentResult.data ?? []) {
        const id = getEquipmentId(raw);
        if (!id) continue;

        const item: EquipmentItem = {
          id, // critical: stable string id for DnD
          full_name: buildEquipmentLabel(raw),
          role: null,
          project_id: raw.project_id ?? null,
          is_available: true,
          designation: raw.category_name ?? null,
          phone: null,

          eqpt_no: raw.eqpt_no ?? null,
          category_id: raw.category_id ?? null,
          category_name: raw.category_name ?? null,
          make: raw.make ?? null,
          model: raw.model ?? null,
          license: raw.license ?? null,
          serial_number: raw.serial_number ?? null,
          vin: raw.vin ?? null,
          engine_tier: raw.engine_tier ?? null,
          ein: raw.ein ?? null,
          purchase_date: raw.purchase_date ?? null,
          purchase_price: raw.purchase_price ?? null,
          insured_amount: raw.insured_amount ?? null,
          purchased_from: raw.purchased_from ?? null,
          teletrac: raw.teletrac ?? null,
          crew: raw.crew ?? null,
          location: raw.location ?? null,
          notes: raw.notes ?? null,
          model_number: raw.model_number ?? null,
          dashcams: raw.dashcams ?? null,
        } as any;

        // If duplicates exist, keep the latest row (last write wins)
        dedup.set(id, item);
      }

      setInventoryItems(Array.from(dedup.values()));

      setEquipmentCategories(equipmentCategoriesData);
      setAssignmentSections(
        (assignmentSectionsResult.data ?? []) as AssignmentInventorySection[],
      );
      setMaterialItems((materialsResult.data ?? []) as MaterialItem[]);
      setMaterialAllocations(
        (materialAllocationsResult.data ?? []) as MaterialAllocation[],
      );

      // caps
      const caps: ProjectCaps = {};
      for (const r of capsData) {
        const pid = String(r.project_id);
        const roleCode = normRole(r.role as string | null);
        const cap = Number(r.capacity ?? 0);
        (caps[pid] ||= {})[roleCode] = cap;
      }
      setProjectCaps(caps);

      const assignmentRows = (assignmentResult.data ?? []) as ProjectAssignmentRow[];
      setProjectAssignments(assignmentRows);

      const notesMap: Record<string, string> = {};
      for (const row of assignmentRows) {
        if (!row?.employee_id || !row?.project_id) continue;
        notesMap[noteKey(String(row.project_id), String(row.employee_id))] =
          row.notes ?? "";
      }
      setAssignmentNotes(notesMap);

      // realtime refresh for project_assignments only
      if (!empChannelRef.current) {
        empChannelRef.current = supabase!
          .channel("assignments-refresh")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "project_assignments" },
            async () => {
              try {
                await loadProjectAssignments();
              } catch (e) {
                console.warn("[realtime] assignments refresh warn", e);
              }
            },
          )
          .subscribe();
      }
    } catch (e: any) {
      console.error("[loadData] error", e);
      setErrorMsg(e?.message ?? "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void safeLoadData();
    return () => {
      if (empChannelRef.current) supabase!.removeChannel(empChannelRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function getProjectName(id: string | null): string {
    if (!id) return "Employees";
    return projById[String(id)]?.name ?? String(id);
  }

  return {
    employees,
    setEmployees,
    projects,
    setProjects,
    projectCaps,
    inventoryItems,
    setInventoryItems,
    equipmentCategories,
    setEquipmentCategories,
    assignmentSections,
    setAssignmentSections,
    materialItems,
    setMaterialItems,
    materialAllocations,
    setMaterialAllocations,
    projectAssignments,
    setProjectAssignments,
    assignmentNotes,
    setAssignmentNotes,

    loading,
    errorMsg,

    projById,
    empById,
    employeesAvailable,
    employeeColumns,
    inventoryColumns,
    materialColumns,

    getProjectName,
    loadProjectAssignments,
    safeLoadData,
  };
}
