// pages/vac/hooks/useVacSchedule.ts
import { useEffect, useMemo, useRef, useState } from "react";
import type { DropResult } from "@hello-pangea/dnd";
import { supabase } from "../../../supabaseClient";

import type {
  VacJob,
  VacJobsByDate as JobsByDate,
  VacGridDay as GridDay,
  VacLogEntry as PavingLogEntry,
} from "../types";

import { cryptoRandomId } from "../../shared/utils/id";
import {
  addDays,
  buildMonthGridDays,
  buildWeekGridDays,
  formatDayLabel,
  parseDayFromDroppable,
  startOfMonth,
  toISODate,
} from "../../paving/utils/pavingDates";
import { downloadPavingSchedulePdf } from "../../paving/utils/pavingScheduleDownload";
import { randomPleasantHex } from "../utils/vacColor";
import { formatEquipmentDisplayName } from "../utils/vacFormatters";
import {
  loadVacEmployeeLookup,
  loadVacEquipmentLookup,
} from "../utils/vacLookupCache";
import { usePavingLogs } from "../../paving/hooks/usePavingLogs";
import { useIsMobile } from "../../shared/hooks/useIsMobile";

export const VAC_SCHEDULED_COLOR = "#0a2a5e";
export const VAC_DONE_COLOR = "#15803d";

const DEFAULT_LEFT_PANEL_WIDTH = 360;
const MIN_LEFT_PANEL_WIDTH = 280;
const MAX_LEFT_PANEL_WIDTH = 620;
const RESIZE_HANDLE_OFFSET_PX = 16;
const PICKER_RESULT_LIMIT = 50;
const DAYS_PER_WEEK = 7;
const WEEK_END_OFFSET_DAYS = DAYS_PER_WEEK - 1;

export type SimpleItem = { id: string; name: string };
export type SimpleEmployeeItem = SimpleItem & { color_hex?: string | null };

type VacJobEmployeeRow = {
  job_id: string;
  employee: { id: string; full_name: string; color_hex?: string | null } | null;
  employee_color_hex?: string | null;
};

export type VacJobWithAssignments = VacJob & {
  assignedEmployees?: SimpleItem[];
  assignedEquipment?: SimpleItem[];
};

function getTodayWeekStart(): Date {
  const today = new Date();
  const week = buildWeekGridDays(today);
  return week[0]?.date ?? today;
}

export function useVacSchedule(actor: string | null) {
  const isMobile = useIsMobile();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [jobs, setJobs] = useState<VacJobWithAssignments[]>([]);

  const [currentMonth, setCurrentMonth] = useState<Date>(() =>
    startOfMonth(new Date())
  );

  // Mobile: anchor to CURRENT WEEK (not month start)
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() =>
    getTodayWeekStart()
  );

  const todayISO = useMemo(() => toISODate(new Date()), []);

  // logs
  const logs = usePavingLogs({ actor, projects: [], mode: "vac" });

  // send/download
  const [sendingSchedule, setSendingSchedule] = useState(false);
  const [sendScheduleError, setSendScheduleError] = useState<string | null>(
    null
  );

  const [downloadingSchedule, setDownloadingSchedule] = useState(false);
  const [downloadScheduleError, setDownloadScheduleError] = useState<
    string | null
  >(null);

  // Pools (left panel)
  const [vacAssignMode, setVacAssignMode] = useState<"employees" | "equipment">(
    "employees"
  );
  const [vacEmployees, setVacEmployees] = useState<SimpleEmployeeItem[]>([]);
  const [vacEquipment, setVacEquipment] = useState<SimpleItem[]>([]);

  // Employee colors in-memory (source of truth = DB employees.color_hex)
  const [employeeColors, setEmployeeColors] = useState<Record<string, string>>(
    {}
  );
  const employeeColorsRef = useRef<Record<string, string>>({});
  useEffect(() => {
    employeeColorsRef.current = employeeColors;
  }, [employeeColors]);

  // "+" add existing employee/equipment into pool
  const [isAddPickerOpen, setIsAddPickerOpen] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerResults, setPickerResults] = useState<SimpleItem[]>([]);
  const [selectedAddId, setSelectedAddId] = useState<string>("");

  // Left resize
  const [leftPanelWidth, setLeftPanelWidth] = useState<number>(
    DEFAULT_LEFT_PANEL_WIDTH
  );
  const [isResizingLeft, setIsResizingLeft] = useState(false);

  useEffect(() => {
    if (!isResizingLeft) return;

    const onMove = (e: MouseEvent) => {
      const next = Math.max(
        MIN_LEFT_PANEL_WIDTH,
        Math.min(MAX_LEFT_PANEL_WIDTH, e.clientX - RESIZE_HANDLE_OFFSET_PX)
      );
      setLeftPanelWidth(next);
    };
    const onUp = () => setIsResizingLeft(false);

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [isResizingLeft]);

  // Keep mobile week aligned when month changes
  useEffect(() => {
    if (!isMobile) return;

    const today = new Date();
    const isSameMonth =
      today.getFullYear() === currentMonth.getFullYear() &&
      today.getMonth() === currentMonth.getMonth();

    if (isSameMonth) {
      setCurrentWeekStart(getTodayWeekStart());
    } else {
      const wk = buildWeekGridDays(currentMonth);
      setCurrentWeekStart(wk[0]?.date ?? currentMonth);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, currentMonth]);

  function getJobDisplayName(job: VacJob): string {
    if (job.project_name_snapshot) return job.project_name_snapshot;
    const v = job as any;
    if (v.location && v.description) return `${v.location} - ${v.description}`;
    if (v.location) return v.location;
    if (v.description) return v.description;
    if (v.division) return v.division;
    return job.id;
  }

  async function ensureEmployeeColor(employeeId: string, preferred?: string) {
    const existing = employeeColorsRef.current[employeeId];
    if (existing) return existing;

    const next = preferred ?? randomPleasantHex();

    // optimistic local
    setEmployeeColors((prev) =>
      prev[employeeId] ? prev : { ...prev, [employeeId]: next }
    );

    // best-effort persist
    try {
      await supabase.from("employees").update({ color_hex: next }).eq("id", employeeId);
    } catch (e) {
      console.warn("[vac] failed to persist employee color", e);
    }

    return next;
  }

  async function setEmployeeColor(employeeId: string, colorHex: string) {
    setEmployeeColors((prev) => ({ ...prev, [employeeId]: colorHex }));

    const { error } = await supabase
      .from("employees")
      .update({ color_hex: colorHex })
      .eq("id", employeeId);

    if (error) {
      console.error("[vac] failed to save employee color", error);
      alert("Failed to save employee color. Reloading...");
      void loadData();
      return;
    }
  }

  async function removeFromVacAssignments(mode: "employees" | "equipment", id: string) {
    if (mode === "employees") {
      const { error } = await supabase
        .from("vac_assignment_employees")
        .delete()
        .eq("employee_id", id);

      if (error) {
        alert("Failed to remove employee");
        return;
      }
    } else {
      const { error } = await supabase
        .from("vac_assignment_equipment")
        .delete()
        .eq("equipment_id", id);

      if (error) {
        alert("Failed to remove equipment");
        return;
      }
    }

    await loadData();
  }

  const monthGridDays: GridDay[] = useMemo(
    () => buildMonthGridDays(currentMonth),
    [currentMonth]
  );
  const weekGridDays: GridDay[] = useMemo(
    () => buildWeekGridDays(currentWeekStart),
    [currentWeekStart]
  );
  const gridDays = isMobile ? weekGridDays : monthGridDays;

  const jobsByDate: JobsByDate = useMemo(() => {
    const map: JobsByDate = {};
    for (const j of jobs) {
      if (!j.scheduled_date) continue;
      if (!map[j.scheduled_date]) map[j.scheduled_date] = [];
      map[j.scheduled_date].push(j);
    }
    return map;
  }, [jobs]);

  async function loadAssignmentsForJobs(jobIds: string[]) {
    if (jobIds.length === 0) {
      return {
        empMap: new Map<string, SimpleItem[]>(),
        eqMap: new Map<string, SimpleItem[]>(),
        empColorMap: new Map<string, string>(),
      };
    }

    const { data: empRows, error: empErr } = await supabase
      .from("vac_job_employees")
      .select(
        "job_id, employee_color_hex, employee:employees(id, full_name, color_hex)"
      )
      .in("job_id", jobIds);

    if (empErr) throw empErr;

    const { data: eqRows, error: eqErr } = await supabase
      .from("vac_job_equipment")
      .select("job_id, equipment:equipment(id, eqpt_no, model, make)")
      .in("job_id", jobIds);

    if (eqErr) throw eqErr;

    const empMap = new Map<string, SimpleItem[]>();
    const empColorMap = new Map<string, string>();

    for (const r of (empRows ?? []) as unknown as VacJobEmployeeRow[]) {
      const jobId = r.job_id as string;
      const e = r.employee;
      if (!e?.id) continue;

      const color = (r.employee_color_hex ?? e.color_hex ?? null) as string | null;
      if (color) empColorMap.set(e.id, color);

      if (!empMap.has(jobId)) empMap.set(jobId, []);
      empMap.get(jobId)!.push({ id: e.id, name: e.full_name });
    }

    const eqMap = new Map<string, SimpleItem[]>();
    for (const r of eqRows ?? []) {
      const jobId = (r as any).job_id as string;
      const eq = (r as any).equipment;
      if (!eq?.id) continue;
      if (!eqMap.has(jobId)) eqMap.set(jobId, []);
      eqMap.get(jobId)!.push({ id: eq.id, name: formatEquipmentDisplayName(eq) });
    }

    return { empMap, eqMap, empColorMap };
  }

  async function loadVacJobsWithOptionalNotes() {
    const selectWithNotes =
      "id, project_id, project_name_snapshot, job_date, scheduled_date, division, location, description, status, job_hex_color, job_notes";
    const selectWithoutNotes =
      "id, project_id, project_name_snapshot, job_date, scheduled_date, division, location, description, status, job_hex_color";

    const r1 = await supabase.from("vac_jobs").select(selectWithNotes).order("job_date", {
      ascending: true,
    });

    if (!r1.error) return { rows: (r1.data ?? []) as any[], hasNotes: true };

    const msg = (r1.error as any)?.message?.toLowerCase?.() ?? "";
    if (msg.includes("job_notes") || msg.includes("column")) {
      const r2 = await supabase.from("vac_jobs").select(selectWithoutNotes).order("job_date", {
        ascending: true,
      });

      if (r2.error) throw r2.error;
      return { rows: (r2.data ?? []) as any[], hasNotes: false };
    }

    throw r1.error;
  }

  async function loadData() {
    try {
      setLoading(true);
      setErrorMsg(null);

      const [{ rows }, poolEmpResult, poolEqResult] = await Promise.all([
        loadVacJobsWithOptionalNotes(),
        supabase
          .from("vac_assignment_employees")
          .select("employee:employees(id, full_name, color_hex)")
          .order("added_at", { ascending: true }),
        supabase
          .from("vac_assignment_equipment")
          .select("equipment:equipment(id, eqpt_no, model, make)")
          .order("added_at", { ascending: true }),
      ]);

      if (poolEmpResult.error) throw poolEmpResult.error;
      if (poolEqResult.error) throw poolEqResult.error;

      const baseJobs: VacJobWithAssignments[] = rows.map((r) => {
        const isDone =
          r.status === "completed" || r.status === "done" || r.status === "complete";

        const job: VacJobWithAssignments = {
          id: r.id,
          project_id: r.project_id ?? null,
          scheduled_date: r.scheduled_date ?? r.job_date ?? null,
          foreman: null,
          is_done: isDone,
          project_notes: r.job_notes ?? null,
          project_name_snapshot: r.project_name_snapshot ?? null,
          project: undefined,
          job_color_hex:
            r.job_hex_color ?? (isDone ? VAC_DONE_COLOR : VAC_SCHEDULED_COLOR),
          assignedEmployees: [],
          assignedEquipment: [],
        };

        (job as any).division = r.division ?? null;
        (job as any).location = r.location ?? null;
        (job as any).description = r.description ?? null;
        (job as any).status = r.status ?? null;

        return job;
      });

      const jobIds = baseJobs.map((j) => j.id);
      const { empMap, eqMap, empColorMap } = await loadAssignmentsForJobs(jobIds);

      if (empColorMap.size > 0) {
        setEmployeeColors((prev) => {
          const next = { ...prev };
          for (const [empId, color] of empColorMap.entries()) {
            if (!next[empId]) next[empId] = color;
          }
          return next;
        });
      }

      const toResetColorIds: string[] = [];

      const mergedJobs: VacJobWithAssignments[] = baseJobs.map((j) => {
        const assignedEmployees = empMap.get(j.id) ?? [];
        const assignedEquipment = eqMap.get(j.id) ?? [];

        let nextColor = j.job_color_hex ?? VAC_SCHEDULED_COLOR;

        if (j.is_done) {
          nextColor = VAC_DONE_COLOR;
        } else if (assignedEmployees.length === 0) {
          if (nextColor !== VAC_SCHEDULED_COLOR) toResetColorIds.push(j.id);
          nextColor = VAC_SCHEDULED_COLOR;
        }

        return { ...j, assignedEmployees, assignedEquipment, job_color_hex: nextColor };
      });

      setJobs(mergedJobs);

      if (toResetColorIds.length > 0) {
        try {
          await supabase.from("vac_jobs").update({ job_hex_color: VAC_SCHEDULED_COLOR }).in("id", toResetColorIds);
        } catch (e) {
          console.warn("[vac] failed to persist color resets", e);
        }
      }

      const emps: SimpleEmployeeItem[] = (poolEmpResult.data ?? [])
        .map((r: any) => r.employee)
        .filter(Boolean)
        .map((e: any) => ({ id: e.id, name: e.full_name, color_hex: e.color_hex ?? null }));

      setVacEmployees(emps);

      setEmployeeColors((prev) => {
        const next = { ...prev };
        for (const e of emps) {
          if (e.color_hex && !next[e.id]) next[e.id] = e.color_hex;
        }
        return next;
      });

      for (const e of emps) {
        if (!e.color_hex) void ensureEmployeeColor(e.id);
      }

      setVacEquipment(
        (poolEqResult.data ?? [])
          .map((r: any) => r.equipment)
          .filter(Boolean)
          .map((e: any) => ({ id: e.id, name: formatEquipmentDisplayName(e) }))
      );
    } catch (e: any) {
      console.error("[vac] load error", e);
      setErrorMsg(e?.message ?? "Failed to load Vac schedule");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function searchPicker(q: string) {
    try {
      setPickerLoading(true);
      setPickerError(null);

      if (vacAssignMode === "employees") {
        if (!q.trim()) {
          const lookup = await loadVacEmployeeLookup();
          setPickerResults(lookup.map(({ id, name }) => ({ id, name })));
          setEmployeeColors((prev) => {
            const next = { ...prev };
            for (const row of lookup) {
              if (row.color_hex && !next[row.id]) next[row.id] = row.color_hex;
            }
            return next;
          });
          return;
        }

        let query = supabase
          .from("employees")
          .select("id, full_name, color_hex")
          .limit(PICKER_RESULT_LIMIT);
        if (q.trim()) query = query.ilike("full_name", `%${q.trim()}%`);
        const { data, error } = await query.order("full_name", { ascending: true });
        if (error) throw error;

        setPickerResults((data ?? []).map((r: any) => ({ id: r.id, name: r.full_name })));

        setEmployeeColors((prev) => {
          const next = { ...prev };
          for (const r of data ?? []) {
            if (r?.id && r?.color_hex && !next[r.id]) next[r.id] = r.color_hex;
          }
          return next;
        });
      } else {
        if (!q.trim()) {
          setPickerResults(await loadVacEquipmentLookup());
          return;
        }

        let query = supabase
          .from("equipment")
          .select("id, eqpt_no, model, make")
          .limit(PICKER_RESULT_LIMIT);
        if (q.trim()) query = query.ilike("eqpt_no", `%${q.trim()}%`);
        const { data, error } = await query.order("eqpt_no", { ascending: true });
        if (error) throw error;

        setPickerResults(
          (data ?? []).map((r: any) => ({ id: r.id, name: formatEquipmentDisplayName(r) }))
        );
      }
    } catch (e: any) {
      console.error("[vac] picker search error", e);
      setPickerError(e?.message ?? "Failed to load list");
    } finally {
      setPickerLoading(false);
    }
  }

  async function openAddPicker() {
    setIsAddPickerOpen(true);
    setPickerError(null);
    setPickerQuery("");
    setPickerResults([]);
    setSelectedAddId("");
    await searchPicker("");
  }

  async function addSelectedToPool() {
    const id = selectedAddId;
    if (!id) return;

    if (vacAssignMode === "employees") {
      const { error } = await supabase.from("vac_assignment_employees").upsert({ employee_id: id });
      if (error) {
        alert("Failed to add employee to Vac Assignments");
        return;
      }
      void ensureEmployeeColor(id);
    } else {
      const { error } = await supabase.from("vac_assignment_equipment").upsert({ equipment_id: id });
      if (error) {
        alert(`Failed to add equipment to Vac Assignments: ${error.message}`);
        return;
      }
    }

    setIsAddPickerOpen(false);
    setSelectedAddId("");
    await loadData();
  }

  async function upsertVacJobEmployee(jobId: string, employeeId: string, employeeColorHex?: string) {
    const tryWithSnapshot = async () =>
      supabase
        .from("vac_job_employees")
        .upsert(
          { job_id: jobId, employee_id: employeeId, employee_color_hex: employeeColorHex ?? null },
          { onConflict: "job_id,employee_id" }
        );

    const tryWithoutSnapshot = async () =>
      supabase
        .from("vac_job_employees")
        .upsert({ job_id: jobId, employee_id: employeeId }, { onConflict: "job_id,employee_id" });

    const res1 = await tryWithSnapshot();
    if (!res1.error) return res1;

    const msg = (res1.error as any)?.message ?? "";
    if (msg.toLowerCase().includes("employee_color_hex") || msg.toLowerCase().includes("column")) {
      return await tryWithoutSnapshot();
    }
    return res1;
  }

  async function updateJobPartial(id: string, patch: Partial<VacJob> & { statusOverride?: string }) {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));

    const updatePayload: any = {};

    if (patch.scheduled_date !== undefined) {
      updatePayload.job_date = patch.scheduled_date;
      updatePayload.scheduled_date = patch.scheduled_date;
    }

    if (patch.is_done !== undefined || patch.statusOverride) {
      const status = patch.statusOverride ? patch.statusOverride : patch.is_done ? "completed" : "scheduled";
      updatePayload.status = status;
    }

    if (patch.job_color_hex !== undefined) updatePayload.job_hex_color = patch.job_color_hex;
    if (patch.project_name_snapshot !== undefined) updatePayload.project_name_snapshot = patch.project_name_snapshot;
    if (patch.project_id !== undefined) updatePayload.project_id = patch.project_id;
    if (patch.project_notes !== undefined) updatePayload.job_notes = patch.project_notes;

    if (Object.keys(updatePayload).length === 0) return;

    try {
      const r1 = await supabase.from("vac_jobs").update(updatePayload).eq("id", id);
      if (!r1.error) return;

      const msg = (r1.error as any)?.message?.toLowerCase?.() ?? "";
      if (msg.includes("job_notes") || msg.includes("schema cache") || msg.includes("column")) {
        const { job_notes, ...rest } = updatePayload;
        const r2 = await supabase.from("vac_jobs").update(rest).eq("id", id);
        if (r2.error) throw r2.error;
        return;
      }

      throw r1.error;
    } catch (e) {
      console.error("[vac] update error", e);
      void loadData();
      alert("Failed to update Vac job. Changes may not be saved.");
    }
  }

  async function assignEmployeeToJob(jobId: string, employeeId: string) {
    const emp = vacEmployees.find((e) => e.id === employeeId);
    if (!emp) return;

    const empColor = employeeColorsRef.current[employeeId] ?? (await ensureEmployeeColor(employeeId));

    setJobs((prev) =>
      prev.map((j) => {
        if (j.id !== jobId) return j;

        const already = (j.assignedEmployees ?? []).some((x) => x.id === employeeId);
        const nextEmps = already ? j.assignedEmployees ?? [] : [...(j.assignedEmployees ?? []), emp];
        return { ...j, assignedEmployees: nextEmps, job_color_hex: empColor };
      })
    );

    const { error } = await upsertVacJobEmployee(jobId, employeeId, empColor);
    if (error) {
      console.error("[vac] assign employee error", error);
      alert("Failed to assign employee. Please refresh and try again.");
      void loadData();
      return;
    }

    const job = jobs.find((j) => j.id === jobId);
    const isDone =
      job?.is_done ||
      (job as any)?.status === "completed" ||
      (job as any)?.status === "done" ||
      (job as any)?.status === "complete";

    if (!isDone) {
      await updateJobPartial(jobId, { job_color_hex: empColor });
    }
  }

  // OK: EXPORTED usage: day "+" will call this after selecting employee
  async function createVacJobForEmployeeOnDate(employeeId: string, isoDate: string) {
    const emp = vacEmployees.find((e) => e.id === employeeId);
    if (!emp) return;

    const empColor = employeeColorsRef.current[employeeId] ?? (await ensureEmployeeColor(employeeId));

    const alreadyExists = jobs.some(
      (j) =>
        j.scheduled_date === isoDate &&
        !j.is_done &&
        (j.assignedEmployees ?? []).some((x) => x.id === employeeId)
    );
    if (alreadyExists) {
      alert(`${emp.name} already has a Vac job on ${formatDayLabel(isoDate)}.`);
      return;
    }

    const baseInsertPayload: any = {
      job_date: isoDate,
      scheduled_date: isoDate,
      status: "scheduled",
      job_hex_color: empColor,
      project_name_snapshot: emp.name,
    };

    const tryInsertWithNotes = async () =>
      supabase
        .from("vac_jobs")
        .insert({ ...baseInsertPayload, job_notes: null })
        .select(
          "id, project_id, project_name_snapshot, job_date, scheduled_date, division, location, description, status, job_hex_color"
        )
        .single();

    const tryInsertWithoutNotes = async () =>
      supabase
        .from("vac_jobs")
        .insert(baseInsertPayload)
        .select(
          "id, project_id, project_name_snapshot, job_date, scheduled_date, division, location, description, status, job_hex_color"
        )
        .single();

    let createdRes = await tryInsertWithNotes();

    if (createdRes.error) {
      const msg = (createdRes.error as any)?.message?.toLowerCase?.() ?? "";
      if (msg.includes("job_notes") || msg.includes("schema cache") || msg.includes("column")) {
        createdRes = await tryInsertWithoutNotes();
      }
    }

    const { data: created, error: createErr } = createdRes;

    if (createErr || !created) {
      console.error("[vac] create job from employee selection failed", createErr);
      alert(createErr?.message ?? "Failed to create Vac job.");
      return;
    }

    const { error: empErr } = await upsertVacJobEmployee(created.id, employeeId, empColor);
    if (empErr) {
      console.error("[vac] assign employee after create failed", empErr);
      alert(empErr.message ?? "Job created but failed to assign employee. Reloading...");
      void loadData();
      return;
    }

    const isDone = created.status === "completed" || created.status === "done" || created.status === "complete";

    const newJob: VacJobWithAssignments = {
      id: created.id,
      project_id: created.project_id ?? null,
      scheduled_date: created.scheduled_date ?? created.job_date ?? isoDate,
      foreman: null,
      is_done: isDone,
      project_notes: null,
      project_name_snapshot: created.project_name_snapshot ?? emp.name,
      project: undefined,
      job_color_hex: created.job_hex_color ?? empColor,
      assignedEmployees: [{ id: emp.id, name: emp.name }],
      assignedEquipment: [],
    };

    (newJob as any).division = created.division ?? null;
    (newJob as any).location = created.location ?? null;
    (newJob as any).description = created.description ?? null;
    (newJob as any).status = created.status ?? "scheduled";

    setJobs((prev) => [...prev, newJob]);

    const entry: PavingLogEntry = {
      id: cryptoRandomId(),
      at: new Date().toISOString(),
      actor: actor ?? null,
      jobId: created.id,
      jobTitle: emp.name,
      action: "ADD",
      fromValue: `Employee: ${emp.name}`,
      toValue: formatDayLabel(isoDate),
      source: "local",
    };
    logs.pushLog(entry);
    void logs.persistLog(entry);
  }

  async function assignEquipmentToJob(jobId: string, equipmentId: string) {
    const eq = vacEquipment.find((e) => e.id === equipmentId);
    if (!eq) return;

    setJobs((prev) =>
      prev.map((j) =>
        j.id !== jobId
          ? j
          : {
              ...j,
              assignedEquipment: (j.assignedEquipment ?? []).some((x) => x.id === equipmentId)
                ? j.assignedEquipment ?? []
                : [...(j.assignedEquipment ?? []), eq],
            }
      )
    );

    const { error } = await supabase
      .from("vac_job_equipment")
      .upsert({ job_id: jobId, equipment_id: equipmentId }, { onConflict: "job_id,equipment_id" });

    if (error) {
      console.error("[vac] assign equipment error", error);
      alert("Failed to assign equipment. Please refresh and try again.");
      void loadData();
    }
  }

  async function removeEquipmentFromJob(jobId: string, equipmentId: string) {
    setJobs((prev) =>
      prev.map((j) =>
        j.id !== jobId
          ? j
          : { ...j, assignedEquipment: (j.assignedEquipment ?? []).filter((e) => e.id !== equipmentId) }
      )
    );

    const { error } = await supabase
      .from("vac_job_equipment")
      .delete()
      .eq("job_id", jobId)
      .eq("equipment_id", equipmentId);

    if (error) {
      console.error("[vac] remove equipment error", error);
      alert("Failed to remove equipment. Please refresh and try again.");
      void loadData();
    }
  }

  async function handleDeleteVacJob(job: VacJob) {
    const jobTitle = getJobDisplayName(job);
    const beforeDate = job.scheduled_date ?? null;

    const ok = window.confirm(`Delete this Vac job?\n\n${jobTitle}`);
    if (!ok) return;

    setJobs((prev) => prev.filter((j) => j.id !== job.id));

    try {
      const [delEmp, delEq] = await Promise.all([
        supabase.from("vac_job_employees").delete().eq("job_id", job.id),
        supabase.from("vac_job_equipment").delete().eq("job_id", job.id),
      ]);

      if (delEmp.error) throw delEmp.error;
      if (delEq.error) throw delEq.error;

      const { error: delJobErr } = await supabase.from("vac_jobs").delete().eq("id", job.id);
      if (delJobErr) throw delJobErr;

      const entry: PavingLogEntry = {
        id: cryptoRandomId(),
        at: new Date().toISOString(),
        actor: actor ?? null,
        jobId: job.id,
        jobTitle,
        action: "DELETE",
        fromValue: formatDayLabel(beforeDate),
        toValue: "Deleted",
        source: "local",
      };

      logs.pushLog(entry);
      void logs.persistLog(entry);
    } catch (e: any) {
      console.error("[vac] delete failed", e);
      alert(e?.message ?? "Failed to delete Vac job. Reloading...");
      void loadData();
    }
  }

  async function handleJobDoneChange(jobId: string, checked: boolean) {
    const color = checked ? VAC_DONE_COLOR : VAC_SCHEDULED_COLOR;
    await updateJobPartial(jobId, { is_done: checked, job_color_hex: color });

    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;

    const entry: PavingLogEntry = {
      id: cryptoRandomId(),
      at: new Date().toISOString(),
      actor: actor ?? null,
      jobId,
      jobTitle: getJobDisplayName(job),
      action: checked ? "MARK_DONE" : "MARK_UNDONE",
      fromValue: checked ? "Incomplete" : "Complete",
      toValue: checked ? "Complete" : "Incomplete",
      source: "local",
    };
    logs.pushLog(entry);
    void logs.persistLog(entry);
  }

  function handleVacNotesChange(jobId: string, value: string) {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, project_notes: value } : j)));
  }

  async function handleVacNotesBlur(jobId: string, value: string) {
    await updateJobPartial(jobId, { project_notes: value });
  }

  async function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;
    if (!destination) return;

    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const destId = destination.droppableId;

    if (draggableId.startsWith("vac-emp:") && destId.startsWith("vac-day-emp:")) {
      const employeeId = draggableId.slice("vac-emp:".length);
      const isoDate = destId.slice("vac-day-emp:".length);
      await createVacJobForEmployeeOnDate(employeeId, isoDate);
      return;
    }

    if (draggableId.startsWith("vac-emp:") && destId.startsWith("vac-job-emp:")) {
      const employeeId = draggableId.slice("vac-emp:".length);
      const jobId = destId.slice("vac-job-emp:".length);
      await assignEmployeeToJob(jobId, employeeId);
      return;
    }

    if (draggableId.startsWith("vac-eq:") && destId.startsWith("vac-job-eq:")) {
      const equipmentId = draggableId.slice("vac-eq:".length);
      const jobId = destId.slice("vac-job-eq:".length);
      await assignEquipmentToJob(jobId, equipmentId);
      return;
    }

    let jobId: string | null = null;
    if (draggableId.startsWith("vac-job:")) jobId = draggableId.slice("vac-job:".length);
    else if (draggableId.startsWith("paving-job:")) jobId = draggableId.slice("paving-job:".length);
    else return;

    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;

    const destDate = parseDayFromDroppable(destId);
    const beforeDate = job.scheduled_date;
    const jobTitle = getJobDisplayName(job);

    if (destDate && !job.is_done && beforeDate !== destDate) {
      await updateJobPartial(job.id, { scheduled_date: destDate, statusOverride: "scheduled" });

      const entry: PavingLogEntry = {
        id: cryptoRandomId(),
        at: new Date().toISOString(),
        actor: actor ?? null,
        jobId: job.id,
        jobTitle,
        action: "MOVE",
        fromValue: formatDayLabel(beforeDate),
        toValue: formatDayLabel(destDate),
        source: "local",
      };
      logs.pushLog(entry);
      void logs.persistLog(entry);
    }
  }

  const goPrevMonth = () =>
    setCurrentMonth((prev) => startOfMonth(new Date(prev.getFullYear(), prev.getMonth() - 1, 1)));
  const goNextMonth = () =>
    setCurrentMonth((prev) => startOfMonth(new Date(prev.getFullYear(), prev.getMonth() + 1, 1)));

  const monthLabel = currentMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const goPrevWeek = () =>
    setCurrentWeekStart((prev) => addDays(prev, -DAYS_PER_WEEK));
  const goNextWeek = () =>
    setCurrentWeekStart((prev) => addDays(prev, DAYS_PER_WEEK));

  const weekEnd = useMemo(
    () => addDays(currentWeekStart, WEEK_END_OFFSET_DAYS),
    [currentWeekStart]
  );
  const weekLabel = `${currentWeekStart.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })} - ${weekEnd.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;

  async function handleSendScheduleToForemen() {
    if (sendingSchedule) return;

    setSendingSchedule(true);
    setSendScheduleError(null);

    try {
      const month = currentMonth.getMonth() + 1;
      const year = currentMonth.getFullYear();

      const { error } = await supabase.functions.invoke("send-paving-schedule", {
        body: { month, year, mode: "vac" },
      });

      if (error) throw error;

      alert("Vac schedule PDF is being sent via SMS to all foremen listed in this month's Vac jobs.");
    } catch (e: any) {
      console.error("[vac] send schedule error", e);
      const msg = e?.message ?? "Failed to send schedule. Please try again.";
      setSendScheduleError(msg);
      alert(msg);
    } finally {
      setSendingSchedule(false);
    }
  }

  async function handleDownloadSchedule() {
    if (downloadingSchedule || loading) return;

    setDownloadScheduleError(null);
    setDownloadingSchedule(true);

    try {
      const month = currentMonth.getMonth() + 1;
      const year = currentMonth.getFullYear();

      await downloadPavingSchedulePdf({
        month,
        year,
        jobs,
        getJobDisplayName,
        mode: "vac",
      });
    } catch (e: any) {
      console.error("[vac] download schedule PDF error", e);
      const msg = e?.message ?? "Failed to download schedule. Please try again.";
      setDownloadScheduleError(msg);
      alert(msg);
    } finally {
      setDownloadingSchedule(false);
    }
  }

  const weekdayLabels = isMobile
    ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return {
    // view state
    isMobile,
    loading,
    errorMsg,
    jobs,
    jobsByDate,
    gridDays,
    todayISO,
    weekdayLabels,

    // header
    monthLabel,
    weekLabel,
    goPrevMonth,
    goNextMonth,
    goPrevWeek,
    goNextWeek,

    // logs
    logs,

    // pools
    vacAssignMode,
    setVacAssignMode,
    vacEmployees,
    vacEquipment,
    employeeColors,
    setEmployeeColor,
    removeFromVacAssignments,

    // picker
    isAddPickerOpen,
    openAddPicker,
    closeAddPicker: () => setIsAddPickerOpen(false),
    pickerLoading,
    pickerError,
    pickerQuery,
    setPickerQuery,
    pickerResults,
    selectedAddId,
    setSelectedAddId,
    searchPicker,
    addSelectedToPool,

    // left resize
    leftPanelWidth,
    isResizingLeft,
    startResizeLeft: () => setIsResizingLeft(true),

    // mutations
    loadData,
    handleDeleteVacJob,
    handleJobDoneChange,
    handleVacNotesChange,
    handleVacNotesBlur,
    removeEquipmentFromJob,

    // OK: used by "+" flow
    createVacJobForEmployeeOnDate,

    // dnd
    onDragEnd,

    // send/download
    sendingSchedule,
    sendScheduleError,
    downloadingSchedule,
    downloadScheduleError,
    handleSendScheduleToForemen,
    handleDownloadSchedule,

    // helpers
    getJobDisplayName,
  };
}
