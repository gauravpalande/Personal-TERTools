import { useCallback, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";
import type { AssignmentLogEntry } from "./logTypes";
import { cryptoRandomId } from "../shared/utils/id";
import { normRole } from "./utils/assignmentHelpers";

import type { Employee, Project } from "./types";
import type { RoleCode } from "./components/AddEmployeeModalInline";
import { chunk, normalizePersonName } from "./assignmentPageHelpers";

import {
  parseAssignmentExcelFile,
  type ParsedEmployeeAssignment,
} from "./importExcel";

type AssignmentLogRow = {
  target_id: string;
  target_type: string;
  to_project_id: string | null;
  at: string;
};

function toNum(v: unknown): number {
  const n = typeof v === "number" ? v : Number(String(v ?? "").trim());
  return Number.isFinite(n) ? n : 0;
}

function isUuid(v: unknown): boolean {
  const s = String(v ?? "").trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    s,
  );
}

/**
 * Excel may contain "Last, First" while DB stores "First Last".
 * Return multiple normalized keys so lookups work in both cases.
 */
function buildNameKeys(nameRaw: string): string[] {
  const name = String(nameRaw ?? "").trim();
  if (!name) return [];

  const keys = new Set<string>();

  keys.add(normalizePersonName(name));

  if (name.includes(",")) {
    const parts = name.split(",").map((x) => x.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const swapped = `${parts[1]} ${parts[0]}`.trim();
      keys.add(normalizePersonName(swapped));
    }
  }

  return Array.from(keys).filter(Boolean);
}

function resolveProjectIdForJobNumberLoose(
  jobNoRaw: string,
  projects: Project[],
): string | null {
  const jobNo = String(jobNoRaw ?? "").trim();
  if (!jobNo) return null;

  for (const p of projects as any[]) {
    const id = String(p?.id ?? "").trim();
    if (!id) continue;

    const candidates = [
      p?.job_number,
      p?.job_no,
      p?.jobNumber,
      p?.jobNo,
      p?.number,
      p?.code,
      p?.job,
    ]
      .map((x) => String(x ?? "").trim())
      .filter(Boolean);

    if (candidates.some((x) => x === jobNo)) return id;
  }

  const re = new RegExp(`\\b${jobNo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  for (const p of projects as any[]) {
    const id = String(p?.id ?? "").trim();
    if (!id) continue;

    const hay = `${String(p?.name ?? "")} ${String(p?.description ?? "")} ${String(
      p?.job_number ?? "",
    )} ${String(p?.job_no ?? "")} ${String(p?.code ?? "")}`;
    if (re.test(hay)) return id;
  }

  return null;
}

async function computeLastProjectFromAssignmentLogs(
  employeeIds: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (!supabase || employeeIds.length === 0) return result;

  try {
    for (const idsChunk of chunk(employeeIds, 200)) {
      const { data, error } = await supabase
        .from("assignment_logs")
        .select("target_id, target_type, to_project_id, at")
        .in("target_id", idsChunk)
        .eq("target_type", "EMPLOYEE")
        .not("to_project_id", "is", null)
        .order("at", { ascending: false });

      if (error) throw error;

      const rows = (data ?? []) as AssignmentLogRow[];
      for (const r of rows) {
        const empId = String((r as any)?.target_id ?? "").trim();
        const pid = String((r as any)?.to_project_id ?? "").trim();
        if (!empId || !pid) continue;
        if (!result.has(empId)) result.set(empId, pid);
      }
    }
    return result;
  } catch (err) {
    console.warn("[computeLastProjectFromAssignmentLogs] failed", err);
    return new Map();
  }
}

function pickJobNosByRule(p: ParsedEmployeeAssignment): string[] {
  const lastDayJobs = Array.isArray(p.lastDayJobs) ? p.lastDayJobs : [];
  const weekHoursByJobNo = (p.weekHoursByJobNo ?? {}) as Record<string, number>;

  // If exactly one job on last working day -> use it
  if (lastDayJobs.length === 1) return [lastDayJobs[0]];

  // If multiple jobs on last working day -> choose the one with higher weekly hours.
  // OK: FIX: if tie, choose the FIRST job only (do NOT assign both).
  if (lastDayJobs.length >= 2) {
    const [a, b] = lastDayJobs.slice(0, 2);
    const ha = toNum(weekHoursByJobNo[a]);
    const hb = toNum(weekHoursByJobNo[b]);

    if (ha > hb) return [a];
    if (hb > ha) return [b];

    // OK: Tie -> pick first only
    return [a];
  }

  // Fallback: choose max-hours job (already returns one)
  const chosen = Array.isArray(p.chosenJobs) ? p.chosenJobs : [];
  return chosen.length ? [chosen[0]] : [];
}

function filterValidProjectIds(
  candidateIds: string[],
  validProjectIdSet: Set<string>,
): string[] {
  const out: string[] = [];
  for (const id of candidateIds) {
    const pid = String(id ?? "").trim();
    if (!pid) continue;
    if (!isUuid(pid)) continue;
    if (!validProjectIdSet.has(pid)) continue;
    if (!out.includes(pid)) out.push(pid);
  }
  return out;
}

function normalizeRoleForNewEmployeeFromExcel(pg: string | null): string {
  const raw = String(pg ?? "").trim().toUpperCase();
  if (raw === "OEF") return "FM";
  return normRole(pg ?? null);
}

export function useAssignmentExcelImport(opts: {
  actor: string | null;
  availableMode: "employees" | "inventory";

  employees: Employee[];
  projects: Project[];
  projById: Record<string, any>;
  empById: Record<string, any>;

  safeLoadData: () => Promise<void>;
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;

  pushLog?: (e: AssignmentLogEntry) => void;
  persistLog: (e: AssignmentLogEntry) => Promise<void>;
}) {
  const {
    actor,
    availableMode,
    employees,
    projects,
    projById,
    empById,
    safeLoadData,
    setEmployees,
    pushLog,
    persistLog,
  } = opts;

  const fileInputRef = useRef<HTMLInputElement>(null!);
  const [importingExcel, setImportingExcel] = useState(false);

  const getActorForLogs = useCallback(async (): Promise<string | null> => {
    if (actor && actor.trim().length > 0) return actor;

    try {
      const { data, error } = await supabase!.auth.getUser();
      if (error) throw error;

      const u = data?.user;
      if (!u) return null;

      const email = (u.email ?? "").trim();
      if (email) return email;

      const id = (u.id ?? "").trim();
      return id || null;
    } catch {
      return null;
    }
  }, [actor]);

  const makeImportLogEntry = useCallback(
    (p: {
      actorId: string | null;
      employeeId: string;
      employeeName: string;
      toProjectId: string;
      toProjectName: string;
    }): AssignmentLogEntry => {
      const { actorId, employeeId, employeeName, toProjectId, toProjectName } =
        p;

      return {
        id: cryptoRandomId(),
        at: new Date().toISOString(),
        actor: actorId,
        targetType: "EMPLOYEE",
        targetId: employeeId,
        targetName: employeeName,
        fromProjectId: null,
        toProjectId,
        fromProjectName: "Import",
        toProjectName,
        source: "local",
      };
    },
    [],
  );

  const handleImportAssignmentExcel = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      if (availableMode !== "employees") {
        alert("Switch to Employees mode to import employee assignments.");
        return;
      }

      setImportingExcel(true);

      try {
        const actorIdForLogs = await getActorForLogs();

        const parsed: ParsedEmployeeAssignment[] =
          await parseAssignmentExcelFile(file);

        const skipped = parsed.filter((p) => p.skipped);
        const active = parsed.filter((p) => !p.skipped);

        // Employee lookup (supports "First Last" and "Last, First")
        const empByName = new Map<string, Employee>();
        for (const emp of employees) {
          const fullName = String(emp.full_name ?? "").trim();
          for (const k of buildNameKeys(fullName)) {
            empByName.set(k, emp);
          }
        }

        const findEmployeeByExcelName = (excelName: string): Employee | null => {
          for (const k of buildNameKeys(excelName)) {
            const emp = empByName.get(k);
            if (emp) return emp;
          }
          return null;
        };

        const validProjectIdSet = new Set<string>(
          (projects ?? [])
            .map((p: any) => String(p?.id ?? "").trim())
            .filter(Boolean),
        );

        // Full-replacement import:
        // we do NOT delete skipped employees individually anymore.
        // Instead, after the import is fully prepared, we will clear the
        // entire project_assignments table and insert only the new rows.

        // Create missing employees for ACTIVE rows only
        const createdEmployees: Employee[] = [];
        for (const row of active) {
          const existing = findEmployeeByExcelName(row.name);
          if (existing) continue;

          const normalizedRole = normalizeRoleForNewEmployeeFromExcel(row.pg);

          const { data: inserted, error } = await supabase!
            .from("employees")
            .insert({
              full_name: row.name.trim(),
              role: normalizedRole,
            })
            .select("*")
            .single();

          if (error) throw error;

          const newEmp: Employee = {
            id: inserted.id,
            full_name: inserted.full_name ?? row.name.trim(),
            role: normRole(inserted.role ?? normalizedRole) as any,
            role_code: normRole(inserted.role ?? normalizedRole) as RoleCode,
            is_available: true,
            designation: inserted.role ?? normalizedRole,
            phone: inserted.phone ?? null,
            designation_raw: inserted.designation_raw ?? null,
            primary_role: inserted.primary_role ?? null,
          } as any;

          for (const k of buildNameKeys(newEmp.full_name ?? row.name.trim())) {
            empByName.set(k, newEmp);
          }

          createdEmployees.push(newEmp);
        }

        // Active employees in this import
        const importEmpIds: string[] = [];
        for (const row of active) {
          const emp = findEmployeeByExcelName(row.name);
          if (!emp) continue;
          importEmpIds.push(emp.id);
        }
        const uniqueImportEmpIds = Array.from(new Set(importEmpIds));

        const lastProjectByEmp = await computeLastProjectFromAssignmentLogs(
          uniqueImportEmpIds,
        );

        const unknownJobNos = new Set<string>();
        const usedFallbackEmpIds = new Set<string>();
        const keptUnassignedDueToMissingJobs: string[] = [];

        const targetsByEmp = new Map<string, string[]>();

        for (const row of active) {
          const emp = findEmployeeByExcelName(row.name);
          if (!emp) continue;

          const jobNos = pickJobNosByRule(row);

          const candidatePids: string[] = [];
          for (const jobNo of jobNos) {
            const pid = resolveProjectIdForJobNumberLoose(jobNo, projects);
            if (!pid) {
              unknownJobNos.add(jobNo);
              continue;
            }
            candidatePids.push(pid);
          }

          const excelValid = filterValidProjectIds(
            candidatePids,
            validProjectIdSet,
          );

          if (excelValid.length > 0) {
            targetsByEmp.set(emp.id, excelValid);
            continue;
          }

          if (row.noValidJobsButHasHours) {
            keptUnassignedDueToMissingJobs.push(row.name);
            continue;
          }

          const lastPid = lastProjectByEmp.get(emp.id);
          if (lastPid) {
            const fallbackValid = filterValidProjectIds(
              [lastPid],
              validProjectIdSet,
            );
            if (fallbackValid.length > 0) {
              targetsByEmp.set(emp.id, fallbackValid);
              usedFallbackEmpIds.add(emp.id);
            }
          }
        }

        // Snapshot existing pairs for changelog "new"
        const existingPairs = new Set<string>();
        {
          const { data: existing, error } = await supabase!
            .from("project_assignments")
            .select("employee_id, project_id");

          if (error) throw error;

          for (const r of existing ?? []) {
            existingPairs.add(
              `${String((r as any).employee_id)}::${String((r as any).project_id)}`,
            );
          }
        }

        // Full-replacement import:
        // clear ALL existing project assignments before inserting the new import rows.
        // Run this only after parsing, employee creation, and target resolution succeed.
        {
          const { error: clearAllErr } = await supabase!
            .from("project_assignments")
            .delete()
            .not("employee_id", "is", null);

          if (clearAllErr) throw clearAllErr;
        }

        // Insert targets
        const upserts: Array<{
          employee_id: string;
          project_id: string;
          notes: null;
        }> = [];
        for (const [empId, pids] of targetsByEmp.entries()) {
          for (const pid of pids) {
            upserts.push({
              employee_id: empId,
              project_id: pid,
              notes: null,
            });
          }
        }

        if (upserts.length > 0) {
          const { error } = await supabase!
            .from("project_assignments")
            .upsert(upserts, { onConflict: "employee_id,project_id" });

          if (error) throw error;
        }

        // Changelog entries (new pairs only)
        let logsWritten = 0;
        for (const u of upserts) {
          const key = `${u.employee_id}::${u.project_id}`;
          if (existingPairs.has(key)) continue;

          const employeeName =
            empById[u.employee_id]?.full_name ??
            employees.find((x) => x.id === u.employee_id)?.full_name ??
            createdEmployees.find((x) => x.id === u.employee_id)?.full_name ??
            u.employee_id;

          const toProjectName = projById[u.project_id]?.name ?? u.project_id;

          const logEntry = makeImportLogEntry({
            actorId: actorIdForLogs,
            employeeId: u.employee_id,
            employeeName,
            toProjectId: u.project_id,
            toProjectName,
          });

          pushLog?.(logEntry);
          try {
            // eslint-disable-next-line no-await-in-loop
            await persistLog(logEntry);
            logsWritten++;
          } catch (logErr) {
            console.warn("[importExcel] persistLog failed", logErr);
          }
        }

        await safeLoadData();

        // merge created employees locally
        if (createdEmployees.length > 0) {
          setEmployees((prev) => {
            const existingIds = new Set(prev.map((x) => x.id));
            const add = createdEmployees.filter((x) => !existingIds.has(x.id));
            return add.length ? [...add, ...prev] : prev;
          });
        }

        // Summary
        const msgLines: string[] = [];
        msgLines.push(`Imported: ${file.name}`);
        msgLines.push(`Employees processed (active): ${active.length}`);
        msgLines.push(
          `Employees unavailable (TOTAL=0 / Off / Disability / X / OUT/FMLA/etc): ${skipped.length}`,
        );
        msgLines.push(
          `Employees kept unassigned (hours present but no job # in Excel): ${keptUnassignedDueToMissingJobs.length}`,
        );
        msgLines.push(`Employees updated: ${targetsByEmp.size}`);
        msgLines.push(`Assignments applied: ${upserts.length}`);
        msgLines.push(`History fallback used: ${usedFallbackEmpIds.size}`);
        msgLines.push(`Changelog entries written: ${logsWritten}`);
        msgLines.push("");
        msgLines.push(
          `Rule: Assign based on last working day. If 2 jobs on last day, choose higher weekly hours (tie -> first job only).`,
        );
        msgLines.push(
          `Import mode: Full replacement. All existing project assignments were cleared before inserting the imported assignment rows.`,
        );
        msgLines.push(
          `Note: Employees with unavailable rows or with hours but no valid job # remain unassigned after import.`,
        );

        alert(msgLines.join("\n"));
      } catch (err: any) {
        console.error("[importExcel] error", err);
        alert(`Import failed: ${err?.message ?? String(err)}`);
      } finally {
        setImportingExcel(false);
      }
    },
    [
      availableMode,
      employees,
      projects,
      projById,
      empById,
      getActorForLogs,
      makeImportLogEntry,
      pushLog,
      persistLog,
      safeLoadData,
      setEmployees,
    ],
  );

  return {
  fileInputRef: fileInputRef as React.RefObject<HTMLInputElement>,
  importingExcel,
  handleImportAssignmentExcel,
  triggerFilePicker: () => fileInputRef.current?.click(),
};
}