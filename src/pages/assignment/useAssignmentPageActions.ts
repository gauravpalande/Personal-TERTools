import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";
import type { Employee as EmployeeT } from "./components/Column";
import type { UpdatedEmployee } from "./components/EditEmployeeModal";
import type { ProjectEditable } from "./components/EditProjectModal";
import type { EquipmentEditable } from "./components/EditEquipmentModal";
import type { RoleCode } from "./components/AddEmployeeModalInline";
import type { AssignmentLogEntry } from "./logTypes";
import { cryptoRandomId } from "../shared/utils/id";
import {
  buildEquipmentLabel,
  normRole,
} from "./utils/assignmentHelpers";
import { deleteProjectKeepJobs, persistAssignmentNote } from "./api";
import { clearAssignmentProjectCaches } from "./assignmentCache";
import { getEquipmentId } from "./assignmentPageHelpers";
import { noteKey } from "./utils";
import { archiveAssignmentProject } from "../shared/projectArchiveApi";
import type {
  AvailableMode,
  Employee,
  EquipmentItem,
  NotesModalState,
  Project,
} from "./types";

type ProjectLogAction = "PROJECT_CREATE" | "PROJECT_UPDATE" | "PROJECT_DELETE";
type EmployeeLogAction = "EMPLOYEE_CREATE" | "EMPLOYEE_UPDATE";

type UseAssignmentPageActionsArgs = {
  actor: string | null;

  employees: Employee[];
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;

  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;

  inventoryItems: EquipmentItem[];
  setInventoryItems: React.Dispatch<React.SetStateAction<EquipmentItem[]>>;

  projectAssignments: Array<{
    employee_id: string;
    project_id: string;
    notes: string | null;
  }>;
  setProjectAssignments: React.Dispatch<
    React.SetStateAction<
      Array<{
        employee_id: string;
        project_id: string;
        notes: string | null;
      }>
    >
  >;

  assignmentNotes: Record<string, string>;
  setAssignmentNotes: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;

  projById: Record<string, Project>;
  empById: Record<string, Employee>;

  setLogFilterTargetId: (v: string) => void;
  setSelectedAvailableId: React.Dispatch<React.SetStateAction<string | null>>;
  setAvailableMode: React.Dispatch<
    React.SetStateAction<AvailableMode>
  >;
  canDeleteProjects: boolean;

  safeLoadData: () => Promise<void>;
};

export function useAssignmentPageActions({
  actor,
  employees,
  setEmployees,
  projects,
  setProjects,
  inventoryItems,
  setInventoryItems,
  projectAssignments,
  setProjectAssignments,
  assignmentNotes,
  setAssignmentNotes,
  projById,
  empById,
  setLogFilterTargetId,
  setSelectedAvailableId,
  setAvailableMode,
  canDeleteProjects,
  safeLoadData,
}: UseAssignmentPageActionsArgs) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuPanelRef = useRef<HTMLDivElement | null>(null);
  const mobileScrollRef = useRef<HTMLDivElement | null>(null);

  const [addEmployeeOpen, setAddEmployeeOpen] = useState(false);
  const [addEmployeeDefaultRole, setAddEmployeeDefaultRole] = useState("");
  const [addEquipmentOpen, setAddEquipmentOpen] = useState(false);
  const [addEquipmentDefaultCategoryId, setAddEquipmentDefaultCategoryId] =
    useState<string | null>(null);

  const [editingEmployee, setEditingEmployee] = useState<EmployeeT | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editingEquipment, setEditingEquipment] =
    useState<EquipmentEditable | null>(null);

  const [notesModal, setNotesModal] = useState<NotesModalState>({ open: false });
  const [archivingProjectId, setArchivingProjectId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (mobileMenuPanelRef.current?.contains(t)) return;
      if (mobileMenuBtnRef.current?.contains(t)) return;
      setMobileMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown as any, {
      passive: true,
    } as any);
    window.addEventListener("touchstart", onPointerDown as any, {
      passive: true,
    } as any);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown as any);
      window.removeEventListener("touchstart", onPointerDown as any);
    };
  }, [mobileMenuOpen]);

  const getActorForLogs = useCallback(async (): Promise<string | null> => {
    if (actor && actor.trim()) return actor;
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      const user = data?.user;
      if (!user) return null;
      return user.email?.trim() || user.id?.trim() || null;
    } catch {
      return null;
    }
  }, [actor]);

  const persistLog = useCallback(async (entry: AssignmentLogEntry) => {
    const payload = {
      at: entry.at,
      actor: entry.actor,
      target_type: entry.targetType,
      target_id: entry.targetId,
      target_name: entry.targetName,
      from_project_id: entry.fromProjectId,
      to_project_id: entry.toProjectId,
      from_project_name: entry.fromProjectName,
      to_project_name: entry.toProjectName,
      action: entry.action ?? null,
      meta: entry.meta ?? null,
    };
    const { error } = await supabase.from("assignment_logs").insert(payload);
    if (error) throw error;
  }, []);

  const makeProjectLog = useCallback(
    async (p: {
      action: ProjectLogAction;
      projectId: string;
      projectName: string;
      before?: unknown;
      after?: unknown;
    }): Promise<AssignmentLogEntry> => {
      const actorId = await getActorForLogs();
      return {
        id: cryptoRandomId(),
        at: new Date().toISOString(),
        actor: actorId,
        targetType: "PROJECT",
        targetId: p.projectId,
        targetName: p.projectName,
        fromProjectId: null,
        toProjectId: null,
        fromProjectName: null,
        toProjectName: null,
        source: "local",
        action: p.action,
        meta: {
          before: p.before ?? null,
          after: p.after ?? null,
        },
      };
    },
    [getActorForLogs],
  );

  const makeEmployeeLog = useCallback(
    async (p: {
      action: EmployeeLogAction;
      employeeId: string;
      employeeName: string;
      before?: unknown;
      after?: unknown;
    }): Promise<AssignmentLogEntry> => {
      const actorId = await getActorForLogs();
      return {
        id: cryptoRandomId(),
        at: new Date().toISOString(),
        actor: actorId,
        targetType: "EMPLOYEE",
        targetId: p.employeeId,
        targetName: p.employeeName,
        fromProjectId: null,
        toProjectId: null,
        fromProjectName: null,
        toProjectName: null,
        source: "local",
        action: p.action,
        meta: {
          before: p.before ?? null,
          after: p.after ?? null,
        },
      };
    },
    [getActorForLogs],
  );

  const handleToggleAvailableMode = useCallback(() => {
    setAvailableMode((prev) =>
      prev === "employees" ? "inventory" : "employees",
    );
    setLogFilterTargetId("__all__");
    setSelectedAvailableId(null);
  }, [setAvailableMode, setLogFilterTargetId, setSelectedAvailableId]);

  const handleSetAvailableMode = useCallback(
    (mode: AvailableMode) => {
      setAvailableMode(mode);
      setLogFilterTargetId("__all__");
      setSelectedAvailableId(null);
    },
    [setAvailableMode, setLogFilterTargetId, setSelectedAvailableId],
  );

  const handleLogout = useCallback(async () => {
    try {
      localStorage.setItem(
        "ter_previousSessionAt",
        localStorage.getItem("ter_lastActivityAt") || "",
      );
      await supabase.auth.signOut();
    } catch (e) {
      console.error("[auth] logout error", e);
    } finally {
      window.location.href = "/";
    }
  }, []);

  const handleAddProjectClick = useCallback(
    (openCreateProject: () => Promise<void> | void) => {
      void openCreateProject();
    },
    [],
  );

  const openProjectNotesModal = useCallback(
    (projectId: string, emp: EmployeeT) => {
      const projectName = projById[projectId]?.name ?? projectId;
      const employeeId = String((emp as any).id);
      const employeeName = (emp as any).full_name ?? employeeId;
      const k = noteKey(projectId, employeeId);
      const existing = assignmentNotes[k] ?? "";

      setNotesModal({
        open: true,
        projectId,
        projectName,
        employeeId,
        employeeName,
        initialNote: existing,
        draftNote: existing,
        saving: false,
        error: null,
      });
    },
    [assignmentNotes, projById],
  );

  const saveNotesModal = useCallback(async () => {
    if (!notesModal.open) return;

    const { projectId, employeeId } = notesModal;
    const trimmed = (notesModal.draftNote ?? "").trim();

    setNotesModal((prev) => (prev.open ? { ...prev, saving: true } : prev));

    try {
      await persistAssignmentNote({ projectId, employeeId, note: trimmed });

      const k = noteKey(projectId, employeeId);
      setAssignmentNotes((prev) => ({ ...prev, [k]: trimmed }));

      setProjectAssignments((prev) => {
        const exists = prev.some(
          (r) => r.employee_id === employeeId && r.project_id === projectId,
        );
        if (!exists) {
          return [
            ...prev,
            { employee_id: employeeId, project_id: projectId, notes: trimmed },
          ];
        }
        return prev.map((r) =>
          r.employee_id === employeeId && r.project_id === projectId
            ? { ...r, notes: trimmed }
            : r,
        );
      });

      setNotesModal({ open: false });
    } catch (e: any) {
      console.error("[notes] save error", e);
      setNotesModal((prev) =>
        prev.open
          ? { ...prev, saving: false, error: e?.message ?? String(e) }
          : prev,
      );
    }
  }, [notesModal, setAssignmentNotes, setProjectAssignments]);

  const handleEmployeeDblClick = useCallback(
    (emp: EmployeeT) => {
      const full = employees.find((e) => e.id === (emp as any).id);
      setEditingEmployee((full ?? (emp as any)) as EmployeeT);
    },
    [employees],
  );

  const handleEquipmentDblClick = useCallback((emp: EmployeeT) => {
    setEditingEquipment(emp as unknown as EquipmentEditable);
  }, []);

  const handleEmployeeProjectDblClick = useCallback(
    (projectId: string, emp: EmployeeT) => {
      const employeeId = (emp as any).id as string;
      const isAssigned = projectAssignments.some(
        (r) => r.employee_id === employeeId && r.project_id === projectId,
      );
      if (!isAssigned) return;
      const full = employees.find((e) => e.id === employeeId) ?? (emp as any);
      openProjectNotesModal(projectId, full as any);
    },
    [employees, openProjectNotesModal, projectAssignments],
  );

  const handleEmployeeUpdated = useCallback(
    async (updated: UpdatedEmployee) => {
      const before =
        employees.find((e) => e.id === updated.id) ?? empById[updated.id] ?? null;

      let afterForLog: any = null;

      setEmployees((prev) =>
        prev.map((e) =>
          e.id === updated.id
            ? (() => {
                const u: any = updated;
                const normalizedRole = normRole(
                  u.primary_role ??
                    u.role_code ??
                    u.designation_raw ??
                    u.role ??
                    e.role,
                );

                const next = {
                  ...e,
                  full_name: u.full_name ?? e.full_name,
                  role: normalizedRole as any,
                  role_code: normalizedRole as RoleCode,
                  designation: (u.designation ??
                    u.designation_raw ??
                    u.role ??
                    e.designation ??
                    null) as string | null,
                  phone: (u.phone ?? e.phone ?? null) as string | null,
                  designation_raw: (u.designation_raw ??
                    e.designation_raw ??
                    null) as string | null,
                  primary_role: (u.primary_role ?? e.primary_role ?? null) as
                    | string
                    | null,
                };

                afterForLog = next;
                return next;
              })()
            : e,
        ),
      );

      try {
        const log = await makeEmployeeLog({
          action: "EMPLOYEE_UPDATE",
          employeeId: String(updated.id),
          employeeName: String(
            (updated as any)?.full_name ?? before?.full_name ?? "Employee",
          ),
          before,
          after: afterForLog ?? updated,
        });
        await persistLog(log);
      } catch (e) {
        console.error("[employee log] update failed", e);
      }
    },
    [employees, empById, makeEmployeeLog, persistLog, setEmployees],
  );

  const handleEquipmentUpdated = useCallback(
    (updated: EquipmentEditable) => {
      setInventoryItems((prev) =>
        prev.map((e: any) => {
          const prevId = getEquipmentId(e);
          const updId = getEquipmentId(updated as any);
          if (!prevId || !updId || prevId !== updId) return e;

          return {
            ...e,
            ...(updated as any),
            full_name: buildEquipmentLabel({
              eqpt_no: (updated as any).eqpt_no,
              make: (updated as any).make,
              model: (updated as any).model,
              category_name: (updated as any).category_name,
            }),
          };
        }),
      );
    },
    [setInventoryItems],
  );

  const handleProjectDblClick = useCallback((project: Project) => {
    setEditingProject(project);
  }, []);

  const handleProjectUpdated = useCallback(
    async (updated: ProjectEditable) => {
      const before =
        projects.find((p) => p.id === updated.id) ?? projById[updated.id] ?? null;

      setProjects((prev) =>
        prev.map((p) =>
          p.id === updated.id
            ? {
                ...p,
                name: updated.name,
                description: updated.description,
                start_date: updated.start_date ?? null,
                start_time: updated.start_time ?? null,
                location_address: updated.location_address ?? null,
              }
            : p,
        ),
      );

      try {
        const after = { ...(before ?? {}), ...updated };
        const log = await makeProjectLog({
          action: "PROJECT_UPDATE",
          projectId: updated.id,
          projectName: updated.name ?? (before as any)?.name ?? updated.id,
          before,
          after,
        });
        await persistLog(log);
      } catch (e) {
        console.error("[project log] update failed", e);
        alert(
          `Project updated, but log insert failed.\n\n${(e as any)?.message ?? e}`,
        );
      }
    },
    [makeProjectLog, persistLog, projById, projects, setProjects],
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      if (!canDeleteProjects) {
        alert("Only admins can delete projects.");
        return;
      }

      const before =
        projById[projectId] ?? projects.find((p) => p.id === projectId) ?? null;
      const projectName = (before as any)?.name ?? projectId;

      const ok = window.confirm(
        `Delete project "${projectName}"?\n\n` +
          `This will remove the project and its assignments.\n` +
          `Paving/Vac jobs will NOT be deleted; they will remain and be unlinked from this project.`,
      );
      if (!ok) return;

      try {
        await deleteProjectKeepJobs(projectId);
        clearAssignmentProjectCaches();

        try {
          const log = await makeProjectLog({
            action: "PROJECT_DELETE",
            projectId,
            projectName,
            before,
          });
          await persistLog(log);
        } catch (e) {
          console.error("[project log] delete failed", e);
          alert(
            `Project deleted, but log insert failed.\n\n${(e as any)?.message ?? e}`,
          );
        }

        await safeLoadData();
      } catch (e: any) {
        console.error("[deleteProject] error", e);
        alert(`Failed to delete project: ${e?.message ?? e}`);
      }
    },
    [
      canDeleteProjects,
      makeProjectLog,
      persistLog,
      projById,
      projects,
      safeLoadData,
    ],
  );

  const handleArchiveProject = useCallback(
    async (projectId: string) => {
      const before =
        projById[projectId] ??
        projects.find((project) => project.id === projectId) ??
        null;
      const projectName = before?.name ?? projectId;

      const ok = window.confirm(
        `Archive project "${projectName}"?\n\n` +
          "All employees and equipment assigned to this project will be unassigned.\n" +
          "You can restore the project later from the Archive page.",
      );
      if (!ok) return;

      setArchivingProjectId(projectId);

      try {
        const updated = await archiveAssignmentProject(projectId, actor);
        clearAssignmentProjectCaches();

        try {
          const log = await makeProjectLog({
            action: "PROJECT_UPDATE",
            projectId,
            projectName,
            before,
            after: {
              ...(updated ?? before ?? {}),
              is_archived: true,
            },
          });
          await persistLog(log);
        } catch (logError) {
          console.error("[project log] archive failed", logError);
        }

        await safeLoadData();
      } catch (error: any) {
        console.error("[archiveProject] error", error);
        alert(`Failed to archive project: ${error?.message ?? error}`);
      } finally {
        setArchivingProjectId(null);
      }
    },
    [actor, makeProjectLog, persistLog, projById, projects, safeLoadData],
  );

  const handleEmployeeDeleted = useCallback(
    (employeeId: string) => {
      setEmployees((prev) => prev.filter((e) => e.id !== employeeId));
      setProjectAssignments((prev) =>
        prev.filter((r) => r.employee_id !== employeeId),
      );
      setAssignmentNotes((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (k.endsWith(`::${employeeId}`)) delete next[k];
        }
        return next;
      });
      setEditingEmployee(null);
      setSelectedAvailableId((prev) => (prev === employeeId ? null : prev));
    },
    [setAssignmentNotes, setEmployees, setProjectAssignments, setSelectedAvailableId],
  );

  const handleEquipmentDeleted = useCallback(
    (equipmentId: string) => {
      const idStr = String(equipmentId).trim();
      setInventoryItems((prev: any[]) =>
        prev.filter((it: any) => String(getEquipmentId(it)).trim() !== idStr),
      );
      setEditingEquipment(null);
      setSelectedAvailableId((prev) => (prev === idStr ? null : prev));
    },
    [setInventoryItems, setSelectedAvailableId],
  );

  const handleProjectDeleted = useCallback(
    (projectId: string) => {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setProjectAssignments((prev) =>
        prev.filter((r) => r.project_id !== projectId),
      );
      setInventoryItems((prev: any[]) =>
        prev.map((it: any) =>
          String(it?.project_id ?? "") === String(projectId)
            ? { ...it, project_id: null, is_available: true }
            : it,
        ),
      );
      setAssignmentNotes((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (k.startsWith(`${projectId}::`)) delete next[k];
        }
        return next;
      });
      setEditingProject(null);
    },
    [setAssignmentNotes, setInventoryItems, setProjectAssignments, setProjects],
  );

  const handleEmployeeCreated = useCallback(
    async (row: any) => {
      const normalizedRole = normRole(
        row.primary_role ?? row.role_code ?? row.designation_raw ?? row.role ?? null,
      );

      const newEmp: Employee = {
        id: row.id,
        full_name: row.full_name ?? "",
        role: normalizedRole as any,
        role_code: normalizedRole as RoleCode,
        is_available: true,
        designation: (row.designation ??
          row.designation_raw ??
          row.role ??
          normalizedRole ??
          null) as string | null,
        phone: (row.phone ?? null) as string | null,
        designation_raw: (row.designation_raw ?? null) as string | null,
        primary_role: (row.primary_role ?? null) as string | null,
      };

      setEmployees((prev) => [newEmp, ...prev]);

      try {
        const log = await makeEmployeeLog({
          action: "EMPLOYEE_CREATE",
          employeeId: String(newEmp.id),
          employeeName: String(newEmp.full_name ?? "Employee"),
          after: {
            id: newEmp.id,
            full_name: newEmp.full_name,
            role: newEmp.role,
            role_code: newEmp.role_code,
            designation: newEmp.designation,
            phone: newEmp.phone,
            designation_raw: newEmp.designation_raw,
            primary_role: newEmp.primary_role,
          },
        });
        await persistLog(log);
      } catch (e) {
        console.error("[employee log] create failed", e);
      }
    },
    [makeEmployeeLog, persistLog, setEmployees],
  );

  const handleEquipmentCreated = useCallback(
    (created: any) => {
      const label = buildEquipmentLabel({
        eqpt_no: created.eqpt_no ?? undefined,
        make: created.make ?? undefined,
        model: created.model ?? undefined,
        category_name: created.category_name ?? undefined,
      });

      const newItem: EquipmentItem = {
        id: created.id,
        full_name: label,
        role: null,
        project_id: null,
        is_available: true,
        designation: created.category_name,
        phone: null,
        eqpt_no: created.eqpt_no,
        category_id: created.category_id,
        category_name: created.category_name,
        make: created.make,
        model: created.model,
        license: created.license,
        serial_number: created.serial_number,
        vin: created.vin,
        engine_tier: created.engine_tier,
        ein: created.ein,
        purchase_date: created.purchase_date,
        purchase_price: created.purchase_price,
        insured_amount: created.insured_amount,
        purchased_from: created.purchased_from,
        teletrac: created.teletrac,
        crew: created.crew,
        location: created.location,
        notes: created.notes,
        model_number: created.model_number,
        dashcams: created.dashcams,
      };

      setInventoryItems((prev) => [newItem, ...(prev as any[])]);
    },
    [setInventoryItems],
  );

  const inventoryAvailableList = useMemo(() => {
    return (inventoryItems as any[]) ?? [];
  }, [inventoryItems]);

  const inventoryAvailableGroups = useMemo(() => {
    const items = (inventoryItems as any[]) ?? [];
    const map = new Map<string, any[]>();

    for (const it of items) {
      const catRaw = (it as any)?.category_name ?? (it as any)?.designation ?? "Other";
      const category = String(catRaw || "Other").trim() || "Other";
      if (!map.has(category)) map.set(category, []);
      map.get(category)!.push(it);
    }

    return Array.from(map.entries()).map(([category, items]) => ({
      category,
      items,
    }));
  }, [inventoryItems]);

  return {
    mobileMenuOpen,
    setMobileMenuOpen,
    mobileMenuBtnRef: mobileMenuBtnRef as React.RefObject<HTMLButtonElement>,
    mobileMenuPanelRef: mobileMenuPanelRef as React.RefObject<HTMLDivElement>,
    mobileScrollRef: mobileScrollRef as React.RefObject<HTMLDivElement>,

    addEmployeeOpen,
    setAddEmployeeOpen,
    addEmployeeDefaultRole,
    setAddEmployeeDefaultRole,
    addEquipmentOpen,
    setAddEquipmentOpen,
    addEquipmentDefaultCategoryId,
    setAddEquipmentDefaultCategoryId,

    editingEmployee,
    setEditingEmployee,
    editingProject,
    setEditingProject,
    editingEquipment,
    setEditingEquipment,

    notesModal,
    setNotesModal,

    handleToggleAvailableMode,
    handleSetAvailableMode,
    handleLogout,
    handleAddProjectClick,
    handleArchiveProject,
    archivingProjectId,
    handleDeleteProject,
    handleEmployeeDblClick,
    handleEquipmentDblClick,
    handleEmployeeProjectDblClick,
    handleEmployeeUpdated,
    handleEquipmentUpdated,
    handleProjectDblClick,
    handleProjectUpdated,
    handleEmployeeDeleted,
    handleEquipmentDeleted,
    handleProjectDeleted,
    handleEmployeeCreated,
    handleEquipmentCreated,
    saveNotesModal,

    makeProjectLog,
    persistLog,

    inventoryAvailableList,
    inventoryAvailableGroups,
  };
}
