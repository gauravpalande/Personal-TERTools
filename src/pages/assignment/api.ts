// pages/assignment/api.ts
import { supabase } from "../../supabaseClient";
import { noteKey } from "./utils";
import { normRole } from "./utils/assignmentHelpers";

export async function persistEquipmentAssignment(opts: {
  equipmentId: string;
  toIsAvailable: boolean;
  toProjectId: string | null;
}) {
  const { equipmentId, toIsAvailable, toProjectId } = opts;

  if (toIsAvailable) {
    const { error } = await supabase!
      .from("equipment_assignments")
      .delete()
      .eq("equipment_id", equipmentId);
    if (error) throw error;
  } else {
    const { error } = await supabase!
      .from("equipment_assignments")
      .upsert({ equipment_id: equipmentId, project_id: toProjectId }, { onConflict: "equipment_id" });
    if (error) throw error;
  }

  const { error: eqError } = await supabase!
    .from("equipment")
    .update({ project_id: toIsAvailable ? null : toProjectId })
    .eq("id", equipmentId);

  if (eqError) throw eqError;
}

export async function persistAssignmentNote(opts: {
  projectId: string;
  employeeId: string;
  note: string;
}) {
  const { projectId, employeeId, note } = opts;

  const { error } = await supabase!.from("project_assignments").upsert(
    { employee_id: employeeId, project_id: projectId, notes: note },
    { onConflict: "employee_id,project_id" },
  );

  if (error) throw error;
}

export async function persistEmployeeAssignment(opts: {
  employeeId: string;
  fromProjectId: string | null;
  toProjectId: string | null;
  assignmentNotes: Record<string, string>;
}) {
  const { employeeId, fromProjectId, toProjectId, assignmentNotes } = opts;

  if (fromProjectId) {
    const { error } = await supabase!
      .from("project_assignments")
      .delete()
      .eq("employee_id", employeeId)
      .eq("project_id", fromProjectId);
    if (error) throw error;
  }

  if (toProjectId) {
    const existingNote = assignmentNotes[noteKey(toProjectId, employeeId)] ?? "";
    const { error } = await supabase!.from("project_assignments").upsert(
      {
        employee_id: employeeId,
        project_id: toProjectId,
        notes: existingNote.trim() || null,
      },
      { onConflict: "employee_id,project_id" },
    );
    if (error) throw error;
  }
}

/**
 * IMPORTANT:
 * Delete project but keep paving/vac jobs.
 * DB needs RPC: pm_delete_project_keep_jobs(p_project_id uuid)
 */
export async function deleteProjectKeepJobs(projectId: string) {
  const { error } = await supabase!.rpc("pm_delete_project_keep_jobs", {
    p_project_id: projectId,
  });
  if (error) throw error;
}

/* ===========================
   OK: Excel Import helpers
   =========================== */

export async function findEmployeeByName(fullName: string) {
  const name = fullName.trim();
  const { data, error } = await supabase!
    .from("employees")
    .select("id, full_name, role, phone")
    .ilike("full_name", name)
    .limit(1);

  if (error) throw error;
  return (data?.[0] as any) ?? null;
}

export async function createEmployeeIfMissing(opts: {
  fullName: string;
  pg: string | null;
}) {
  const fullName = opts.fullName.trim();
  if (!fullName) throw new Error("Employee name is empty");

  const existing = await findEmployeeByName(fullName);
  if (existing) return existing;

  const role = normRole(opts.pg ?? "OTHER");

  const { data, error } = await supabase!
    .from("employees")
    .insert({
      full_name: fullName,
      role,
    })
    .select("id, full_name, role, phone")
    .single();

  if (error) throw error;
  return data as any;
}

/**
 * Sets employee assignments EXACTLY to projectIds:
 * - deletes existing assignments for employee
 * - inserts/upserts new ones
 */
export async function setEmployeeAssignmentsExact(opts: {
  employeeId: string;
  projectIds: string[];
}) {
  const { employeeId, projectIds } = opts;

  // delete all current assignments for employee
  const { error: delErr } = await supabase!
    .from("project_assignments")
    .delete()
    .eq("employee_id", employeeId);

  if (delErr) throw delErr;

  if (!projectIds.length) return;

  const rows = projectIds.map((pid) => ({
    employee_id: employeeId,
    project_id: pid,
    notes: null as string | null,
  }));

  const { error: insErr } = await supabase!
    .from("project_assignments")
    .upsert(rows, { onConflict: "employee_id,project_id" });

  if (insErr) throw insErr;
}
