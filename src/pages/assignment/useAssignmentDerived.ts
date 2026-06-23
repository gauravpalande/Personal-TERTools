// pages/assignment/useAssignmentDerived.ts
import { useMemo } from "react";
import type { AvailableMode, Project, ProjectAssignmentRow } from "./types";
import {
  employeeSearchText,
  equipmentSearchText,
  getEquipmentId,
  projectSearchText,
} from "./assignmentPageHelpers";

export function useAssignmentDerived(opts: {
  availableMode: AvailableMode;

  employees: any[];
  projects: Project[];
  inventoryItems: any[];
  materialAllocations?: Array<{ project_id: string; quantity: number }>;

  projectAssignments: ProjectAssignmentRow[];
  projById: Record<string, any>;

  searchQ: string;
  isSearching: boolean;
  selectedAvailableId: string | null;
  projectSearchQ?: string;
}) {
  const {
    availableMode,
    employees,
    projects,
    inventoryItems,
    materialAllocations = [],
    projectAssignments,
    projById,
    searchQ,
    isSearching,
    selectedAvailableId,
    projectSearchQ = "",
  } = opts;

  const employeeAssignedProjectsById = useMemo(() => {
    const tmp = new Map<string, string[]>();

    for (const a of projectAssignments) {
      const pid = String(a.project_id);
      const eid = String(a.employee_id);
      const pname = projById[pid]?.name ?? pid;

      const list = tmp.get(eid) ?? [];
      if (!list.includes(pname)) list.push(pname);
      tmp.set(eid, list);
    }

    const out: Record<string, string[]> = {};
    for (const [eid, names] of tmp.entries()) {
      out[eid] = [...names].sort((a, b) => a.localeCompare(b));
    }
    return out;
  }, [projectAssignments, projById]);

  const equipmentAssignedProjectsById = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const it of inventoryItems as any[]) {
      const eid = getEquipmentId(it);
      const pid = it?.project_id ? String(it.project_id) : null;
      if (!eid || !pid) continue;
      const pname = projById[pid]?.name ?? pid;
      out[eid] = [pname];
    }
    return out;
  }, [inventoryItems, projById]);

  const employeeCountByProjectId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of projectAssignments) {
      const pid = String(a.project_id);
      counts[pid] = (counts[pid] ?? 0) + 1;
    }
    return counts;
  }, [projectAssignments]);

  const equipmentCountByProjectId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const it of inventoryItems) {
      const pid = (it as any)?.project_id;
      if (!pid) continue;
      const key = String(pid);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [inventoryItems]);

  const materialCountByProjectId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const allocation of materialAllocations) {
      const pid = allocation?.project_id;
      if (!pid) continue;
      const key = String(pid);
      counts[key] = (counts[key] ?? 0) + Number(allocation.quantity ?? 0);
    }
    return counts;
  }, [materialAllocations]);

  const filteredProjects = useMemo(() => {
    const effectiveProjectSearchQ =
      availableMode === "projects" ? searchQ : projectSearchQ;
    const hasAvailableSearch =
      isSearching &&
      (availableMode === "employees" || availableMode === "inventory");
    const hasProjectSearch = !!effectiveProjectSearchQ;
    const projectQueryMatches = (project: Project) =>
      !hasProjectSearch ||
      projectSearchText(project).includes(effectiveProjectSearchQ);

    if (!hasAvailableSearch) {
      return projects.filter(projectQueryMatches);
    }

    const matchedProjectIds = new Set<string>();

    // selected item narrowing
    if (selectedAvailableId) {
      if (availableMode === "employees") {
        const eid = String(selectedAvailableId);
        for (const a of projectAssignments) {
          if (String(a.employee_id) === eid)
            matchedProjectIds.add(String(a.project_id));
        }
      } else {
        const eqId = String(selectedAvailableId);
        const it = inventoryItems.find((x: any) => getEquipmentId(x) === eqId);
        const pid = (it as any)?.project_id;
        if (pid) matchedProjectIds.add(String(pid));
      }
      return projects.filter(
        (p) => matchedProjectIds.has(String(p.id)) && projectQueryMatches(p),
      );
    }

    // general search
    if (availableMode === "employees") {
      const matchedEmpIds = new Set<string>();
      for (const e of employees) {
        if (employeeSearchText(e).includes(searchQ)) matchedEmpIds.add(e.id);
      }
      for (const a of projectAssignments) {
        const eid = String(a.employee_id);
        if (matchedEmpIds.has(eid)) matchedProjectIds.add(String(a.project_id));
      }
    } else {
      const matchedEqIds = new Set<string>();
      for (const it of inventoryItems) {
        if (equipmentSearchText(it).includes(searchQ))
          matchedEqIds.add(getEquipmentId(it));
      }
      for (const it of inventoryItems) {
        const id = getEquipmentId(it);
        const pid = (it as any)?.project_id;
        if (!pid) continue;
        if (matchedEqIds.has(id)) matchedProjectIds.add(String(pid));
      }
    }

    return projects.filter(
      (p) => matchedProjectIds.has(String(p.id)) && projectQueryMatches(p),
    );
  }, [
    isSearching,
    projectSearchQ,
    selectedAvailableId,
    availableMode,
    searchQ,
    projects,
    employees,
    inventoryItems,
    projectAssignments,
  ]);

  return {
    employeeAssignedProjectsById,
    equipmentAssignedProjectsById,
    employeeCountByProjectId,
    equipmentCountByProjectId,
    materialCountByProjectId,
    filteredProjects,
  };
}
