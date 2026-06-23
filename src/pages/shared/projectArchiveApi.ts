import { supabase } from "../../supabaseClient";
import type { Project } from "../assignment/types";
import type { ArchivedProjectHistoryLogRow } from "../archive/components/archivePageUtils";
import { normRole } from "../assignment/utils/assignmentHelpers";

function normalizeProjectRow(data: unknown): Project | null {
  if (Array.isArray(data)) {
    return ((data[0] as Project | undefined) ?? null) as Project | null;
  }
  return (data as Project | null) ?? null;
}

export async function archiveAssignmentProject(
  projectId: string,
  actor: string | null,
) {
  const { data, error } = await supabase!.rpc("archive_assignment_project", {
    p_project_id: projectId,
    p_actor: actor?.trim() || null,
  });

  if (error) throw error;
  return normalizeProjectRow(data);
}

export async function unarchiveAssignmentProject(projectId: string) {
  const { data, error } = await supabase!.rpc("unarchive_assignment_project", {
    p_project_id: projectId,
  });

  if (error) throw error;
  return normalizeProjectRow(data);
}

export async function loadArchivedProjects() {
  const { data, error } = await supabase!
    .from("projects")
    .select("*")
    .eq("is_archived", true)
    .order("archived_at", { ascending: false })
    .order("name");

  if (error) throw error;
  return (data ?? []) as Project[];
}

export async function loadArchivedProjectHistory(projectIds: string[]) {
  const normalizedProjectIds = projectIds
    .map((projectId) => String(projectId).trim())
    .filter(Boolean);

  if (normalizedProjectIds.length === 0) {
    return [] as ArchivedProjectHistoryLogRow[];
  }

  const { data, error } = await supabase!
    .from("assignment_logs")
    .select(
      "target_id, target_name, target_type, from_project_id, to_project_id",
    )
    .in("target_type", ["EMPLOYEE", "EQUIPMENT"])
    .or(
      `from_project_id.in.(${normalizedProjectIds.join(",")}),to_project_id.in.(${normalizedProjectIds.join(",")})`,
    )
    .order("at", { ascending: false })
    .limit(2000);

  if (error) throw error;
  return (data ?? []) as ArchivedProjectHistoryLogRow[];
}

export async function loadForemanEmployeeIds(employeeIds: string[]) {
  const normalizedEmployeeIds = employeeIds
    .map((employeeId) => String(employeeId).trim())
    .filter(Boolean);

  if (normalizedEmployeeIds.length === 0) {
    return new Set<string>();
  }

  const { data, error } = await supabase!
    .from("employees")
    .select("id, role, primary_role")
    .in("id", normalizedEmployeeIds);

  if (error) throw error;

  const ids = new Set<string>();
  for (const row of data ?? []) {
    const normalizedRole = normRole(
      (row as any).primary_role ?? (row as any).role ?? null,
    );
    if (normalizedRole === "FM") {
      ids.add(String((row as any).id));
    }
  }

  return ids;
}
