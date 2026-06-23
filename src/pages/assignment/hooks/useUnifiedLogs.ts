// hooks/useUnifiedLogs.ts
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import type { ChangeLogItem } from "../../shared/components/ChangeLogsDrawer";

export type UnifiedBoardMode = "employees" | "inventory";

type NameOption = { id: string; name: string };

function safeStr(v: any) {
  return v == null ? "" : String(v);
}

function normalizeEntityType(v: any): "employee" | "equipment" | null {
  const s = safeStr(v).toLowerCase().trim();
  if (s === "employee") return "employee";
  if (s === "equipment") return "equipment";
  return null;
}

// OK: FIX: accept string | null | undefined (prevents TS2345)
function toMs(v?: string | null) {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : 0;
}

function makeProjectSubtitle(row: any): string {
  const action = safeStr(row.action).toUpperCase();

  // Prefer action column; fallback to generic text.
  if (action === "PROJECT_CREATE") return "Created project";
  if (action === "PROJECT_UPDATE") return "Edited project details";
  if (action === "PROJECT_DELETE") return "Deleted project";

  return action ? action : "Project change";
}

function makeProjectTitle(row: any): string {
  const name = safeStr(row.target_name).trim();
  const action = safeStr(row.action).toUpperCase();

  if (action === "PROJECT_CREATE") return `Project created: ${name || "Project"}`;
  if (action === "PROJECT_UPDATE") return `Project updated: ${name || "Project"}`;
  if (action === "PROJECT_DELETE") return `Project deleted: ${name || "Project"}`;

  return name || "Project";
}

function mapAssignmentLogRowToItem(row: any): ChangeLogItem {
  const tt = safeStr(row.target_type).toUpperCase();

  if (tt === "PROJECT") {
    return {
      id: `assign:${row.id}`,
      at: row.at,
      actor: row.actor ?? null,
      title: makeProjectTitle(row),
      subtitle: makeProjectSubtitle(row),
    };
  }

  if (tt === "EMPLOYEE") {
    return {
      id: `assign:${row.id}`,
      at: row.at,
      actor: row.actor ?? null,
      title: makeEmployeeTitle(row),
      subtitle: makeEmployeeSubtitle(row),
    };
  }

  if (tt === "EQUIPMENT") {
    return {
      id: `assign:${row.id}`,
      at: row.at,
      actor: row.actor ?? null,
      title: makeEquipmentTitle(row),
      subtitle: makeEquipmentSubtitle(row),
    };
  }

  const fromName = row.from_project_name ?? "Unassigned";
  const toName = row.to_project_name ?? "Unassigned";

  return {
    id: `assign:${row.id}`,
    at: row.at,
    actor: row.actor ?? null,
    title: row.target_name ?? "Assignment",
    subtitle: `${fromName} -> ${toName}`,
  };
}

function makeEditSubtitle(row: any): string {
  const action = safeStr(row.action || "UPDATE").toUpperCase();
  const field = safeStr(row.field).trim();
  const fromV = safeStr(row.from_value ?? "-");
  const toV = safeStr(row.to_value ?? "-");

  const left = fromV || "-";
  const right = toV || "-";

  // Example: "UPDATE - model | A -> B"
  return `${field ? `${action} - ${field}` : action} | ${left} -> ${right}`;
}

function makeEmployeeSubtitle(row: any): string {
  const action = safeStr(row.action).toUpperCase();

  if (action === "EMPLOYEE_CREATE") return "Added employee";
  if (action === "EMPLOYEE_UPDATE") return "Edited employee details";
  if (action === "EMPLOYEE_DELETE") return "Deleted employee";

  const fromName = row.from_project_name ?? "Unassigned";
  const toName = row.to_project_name ?? "Unassigned";
  return `${fromName} -> ${toName}`;
}

function makeEmployeeTitle(row: any): string {
  const name = safeStr(row.target_name).trim() || "Employee";
  const action = safeStr(row.action).toUpperCase();

  if (action === "EMPLOYEE_CREATE") return `Employee created: ${name}`;
  if (action === "EMPLOYEE_UPDATE") return `Employee updated: ${name}`;
  if (action === "EMPLOYEE_DELETE") return `Employee deleted: ${name}`;

  return name;
}

function makeEquipmentSubtitle(row: any): string {
  const action = safeStr(row.action).toUpperCase();

  if (action === "EQUIPMENT_CREATE") return "Added equipment";
  if (action === "EQUIPMENT_UPDATE") return "Edited equipment details";
  if (action === "EQUIPMENT_DELETE") return "Deleted equipment";

  const fromName = row.from_project_name ?? "Unassigned";
  const toName = row.to_project_name ?? "Unassigned";
  return `${fromName} -> ${toName}`;
}

function makeEquipmentTitle(row: any): string {
  const name = safeStr(row.target_name).trim() || "Equipment";
  const action = safeStr(row.action).toUpperCase();

  if (action === "EQUIPMENT_CREATE") return `Equipment created: ${name}`;
  if (action === "EQUIPMENT_UPDATE") return `Equipment updated: ${name}`;
  if (action === "EQUIPMENT_DELETE") return `Equipment deleted: ${name}`;

  return name;
}

export function useUnifiedLogs({
  availableMode,
  employees,
  inventoryItems,
}: {
  availableMode: UnifiedBoardMode;
  employees: { id: string; full_name: string }[];
  inventoryItems: {
    id: string;
    full_name: string;
    eqpt_no?: string | null;
    make?: string | null;
    model?: string | null;
  }[];
}) {
  const [showLogs, setShowLogs] = useState(false);
  const [logFilterTargetId, setLogFilterTargetId] = useState<string>("__all__");

  const [assignmentRows, setAssignmentRows] = useState<any[]>([]);
  const [changeRows, setChangeRows] = useState<any[]>([]);

  // Build id->name maps so edit logs can show real titles
  const employeeNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of employees ?? []) {
      if (e?.id) m.set(String(e.id), e.full_name ?? "");
    }
    return m;
  }, [employees]);

  const equipmentNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const it of inventoryItems ?? []) {
      const id = (it as any)?.id;
      if (!id) continue;
      const name =
        (it as any)?.full_name ||
        (it as any)?.eqpt_no ||
        `${safeStr((it as any)?.make)} ${safeStr((it as any)?.model)}`.trim() ||
        "Equipment";
      m.set(String(id), name);
    }
    return m;
  }, [inventoryItems]);

  const employeeOptions: NameOption[] = useMemo(
    () =>
      (employees ?? [])
        .map((e) => ({ id: e.id, name: e.full_name }))
        .filter((x) => x.id && x.name)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees],
  );

  const equipmentOptions: NameOption[] = useMemo(
    () =>
      (inventoryItems ?? [])
        .map((e: any) => ({
          id: e.id,
          name: e.full_name || e.eqpt_no || "Equipment",
        }))
        .filter((x) => x.id && x.name)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [inventoryItems],
  );

  const currentFilterOptions =
    availableMode === "employees" ? employeeOptions : equipmentOptions;

  const filterLabel = availableMode === "employees" ? "Employee:" : "Equipment:";
  const filterAllLabel =
    availableMode === "employees" ? "All employees" : "All equipment";

  async function loadLogs() {
    const { data: aData, error: aErr } = await supabase
      .from("assignment_logs")
      .select("*")
      .order("at", { ascending: false })
      .limit(200);

    if (aErr) console.error("[unified logs] assignment load error", aErr);
    setAssignmentRows(aData ?? []);

    const { data: cData, error: cErr } = await supabase
      .from("change_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (cErr) console.error("[unified logs] change load error", cErr);
    setChangeRows(cData ?? []);
  }

  // Realtime subscriptions
  useEffect(() => {
    const ch1 = supabase
      .channel("rt-assignment-logs")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "assignment_logs" },
        (payload: any) => {
          setAssignmentRows((prev) => [payload.new, ...prev].slice(0, 200));
        },
      )
      .subscribe();

    const ch2 = supabase
      .channel("rt-change-logs")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "change_logs" },
        (payload: any) => {
          setChangeRows((prev) => [payload.new, ...prev].slice(0, 200));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch1);
      supabase.removeChannel(ch2);
    };
  }, []);

  const mergedLogItems: ChangeLogItem[] = useMemo(() => {
    const modeIsEmp = availableMode === "employees";

    const filteredAssignments = (assignmentRows ?? []).filter((r) => {
      const tt = safeStr(r.target_type).toUpperCase();

      // Show PROJECT logs only when viewing "All".
      // When a specific employee/equipment is selected, hide project logs
      // because they are not tied to that selected entity.
      if (tt === "PROJECT") {
        return logFilterTargetId === "__all__";
      }

      if (modeIsEmp && tt !== "EMPLOYEE") return false;
      if (!modeIsEmp && tt !== "EQUIPMENT") return false;

      if (logFilterTargetId === "__all__") return true;
      return safeStr(r.target_id) === logFilterTargetId;
    });

    const filteredChanges = (changeRows ?? []).filter((r) => {
      const et = normalizeEntityType(r.entity_type);
      if (modeIsEmp && et !== "employee") return false;
      if (!modeIsEmp && et !== "equipment") return false;

      if (logFilterTargetId === "__all__") return true;
      return safeStr(r.entity_id) === logFilterTargetId;
    });

    const itemsA = filteredAssignments.map(mapAssignmentLogRowToItem);

    const itemsC: ChangeLogItem[] = filteredChanges.map((row) => {
      const et = normalizeEntityType(row.entity_type);
      const entityId = safeStr(row.entity_id);

      const entityName =
        et === "employee"
          ? employeeNameById.get(entityId) || row.entity_name || "Employee"
          : equipmentNameById.get(entityId) || row.entity_name || "Equipment";

      return {
        id: `edit:${row.id}`,
        at: row.created_at ?? new Date().toISOString(),
        actor: row.actor_email ?? row.actor_id ?? null,
        title: entityName,
        subtitle: makeEditSubtitle(row),
      };
    });

    const all = [...itemsA, ...itemsC];
    all.sort((x, y) => toMs(y.at) - toMs(x.at));
    return all.slice(0, 300);
  }, [
    assignmentRows,
    changeRows,
    availableMode,
    logFilterTargetId,
    employeeNameById,
    equipmentNameById,
  ]);

  return {
    showLogs,
    setShowLogs,
    logFilterTargetId,
    setLogFilterTargetId,
    mergedLogItems,
    currentFilterOptions,
    filterLabel,
    filterAllLabel,
    loadLogs,
  };
}
