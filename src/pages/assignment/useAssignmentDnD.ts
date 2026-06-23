// pages/assignment/useAssignmentDnD.ts
import type { DropResult } from "@hello-pangea/dnd";
import type { AssignmentLogEntry } from "./logTypes";
import { cryptoRandomId } from "../shared/utils/id";
import {
  applyEmployeeAssignmentChange,
  validateEmployeeDrop,
} from "./assignmentDndUtils";
import type {
  AvailableMode,
  Employee,
  Project,
  ProjectCaps,
  ProjectAssignmentRow,
  MaterialAllocation,
  MaterialItem,
} from "./types";
import { isDuplicatePkError, parseDraggable } from "./utils";
import { persistEmployeeAssignment, persistEquipmentAssignment } from "./api";
import { supabase } from "../../supabaseClient";

// OK: local helper (same logic as UI)
function getEquipmentId(it: any): string {
  const v = it?.id ?? it?.equipment_id ?? it?.inventory_id ?? it?.equipmentId;
  return v == null ? "" : String(v).trim();
}

export function useAssignmentDnD(opts: {
  actor: string | null;

  availableMode: AvailableMode;

  projects: Project[];
  projectCaps: ProjectCaps;

  // employees side
  empById: Record<string, Employee>;
  employeeColumns: Record<string, Employee[]>;
  projectAssignments: ProjectAssignmentRow[];
  setProjectAssignments: React.Dispatch<
    React.SetStateAction<ProjectAssignmentRow[]>
  >;
  assignmentNotes: Record<string, string>;
  setAssignmentNotes: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
  getProjectName: (id: string | null) => string;

  // inventory side
  inventoryItems: any[];
  setInventoryItems: React.Dispatch<React.SetStateAction<any[]>>;
  materialItems: MaterialItem[];
  setMaterialItems: React.Dispatch<React.SetStateAction<MaterialItem[]>>;
  materialAllocations: MaterialAllocation[];
  setMaterialAllocations: React.Dispatch<
    React.SetStateAction<MaterialAllocation[]>
  >;

  // logs
  pushLog?: (e: AssignmentLogEntry) => void;
  persistLog: (e: AssignmentLogEntry) => Promise<void>;
}) {
  const {
    actor,
    availableMode,
    projects,
    projectCaps,
    empById,
    employeeColumns,
    projectAssignments,
    setProjectAssignments,
    assignmentNotes,
    setAssignmentNotes,
    getProjectName,
    inventoryItems,
    setInventoryItems,
    materialItems,
    setMaterialItems,
    materialAllocations,
    setMaterialAllocations,
    pushLog,
    persistLog,
  } = opts;

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;

    const fromColumnId = source.droppableId;
    const toColumnId = destination.droppableId;

    if (fromColumnId === toColumnId && destination.index === source.index)
      return;
    if (fromColumnId === toColumnId) return;

    const parsed = parseDraggable(draggableId);
    if (!parsed) return;

    const toIsAvailable = toColumnId === "unassigned";

    if (availableMode === "materialInventory") {
      const isProjectDrop = !toIsAvailable;
      const materialId = draggableId.startsWith("mat:")
        ? draggableId.slice("mat:".length)
        : parsed.employeeId;
      const material = materialItems.find((item) => item.id === materialId);
      if (!material) return;

      const fromProjectId =
        parsed.kind === "asgn" ? parsed.fromProjectId ?? null : null;
      const toProjectId = isProjectDrop ? String(toColumnId) : null;

      if (!fromProjectId && toProjectId) {
        if (Number(material.quantity_on_hand ?? 0) <= 0) return;

        const prevMaterials = materialItems;
        const prevAllocations = materialAllocations;
        setMaterialItems((prev) =>
          prev.map((item) =>
            item.id === materialId
              ? {
                  ...item,
                  quantity_on_hand: Math.max(
                    0,
                    Number(item.quantity_on_hand ?? 0) - 1,
                  ),
                }
              : item,
          ),
        );
        setMaterialAllocations((prev) => {
          const existing = prev.find(
            (row) =>
              row.material_id === materialId && row.project_id === toProjectId,
          );
          if (existing) {
            return prev.map((row) =>
              row.material_id === materialId && row.project_id === toProjectId
                ? { ...row, quantity: Number(row.quantity ?? 0) + 1 }
                : row,
            );
          }
          return [
            ...prev,
            { material_id: materialId, project_id: toProjectId, quantity: 1 },
          ];
        });

        try {
          const { error: materialError } = await supabase
            .from("assignment_materials")
            .update({
              quantity_on_hand: Math.max(
                0,
                Number(material.quantity_on_hand ?? 0) - 1,
              ),
            })
            .eq("id", materialId);
          if (materialError) throw materialError;

          const currentAllocation =
            materialAllocations.find(
              (row) =>
                row.material_id === materialId && row.project_id === toProjectId,
            )?.quantity ?? 0;
          const { error: allocationError } = await supabase
            .from("assignment_material_allocations")
            .upsert({
              material_id: materialId,
              project_id: toProjectId,
              quantity: currentAllocation + 1,
            });
          if (allocationError) throw allocationError;
        } catch (e: any) {
          setMaterialItems(prevMaterials);
          setMaterialAllocations(prevAllocations);
          alert(`Failed to update material assignment: ${e?.message ?? e}`);
        }
        return;
      }

      if (fromProjectId && toIsAvailable) {
        const prevMaterials = materialItems;
        const prevAllocations = materialAllocations;
        const currentAllocation =
          materialAllocations.find(
            (row) =>
              row.material_id === materialId && row.project_id === fromProjectId,
          )?.quantity ?? 0;
        if (currentAllocation <= 0) return;

        setMaterialItems((prev) =>
          prev.map((item) =>
            item.id === materialId
              ? {
                  ...item,
                  quantity_on_hand: Number(item.quantity_on_hand ?? 0) + 1,
                }
              : item,
          ),
        );
        setMaterialAllocations((prev) =>
          currentAllocation <= 1
            ? prev.filter(
                (row) =>
                  !(
                    row.material_id === materialId &&
                    row.project_id === fromProjectId
                  ),
              )
            : prev.map((row) =>
                row.material_id === materialId && row.project_id === fromProjectId
                  ? { ...row, quantity: Number(row.quantity ?? 0) - 1 }
                  : row,
              ),
        );

        try {
          const { error: materialError } = await supabase
            .from("assignment_materials")
            .update({
              quantity_on_hand: Number(material.quantity_on_hand ?? 0) + 1,
            })
            .eq("id", materialId);
          if (materialError) throw materialError;

          if (currentAllocation <= 1) {
            const { error } = await supabase
              .from("assignment_material_allocations")
              .delete()
              .eq("material_id", materialId)
              .eq("project_id", fromProjectId);
            if (error) throw error;
          } else {
            const { error } = await supabase
              .from("assignment_material_allocations")
              .update({ quantity: currentAllocation - 1 })
              .eq("material_id", materialId)
              .eq("project_id", fromProjectId);
            if (error) throw error;
          }
        } catch (e: any) {
          setMaterialItems(prevMaterials);
          setMaterialAllocations(prevAllocations);
          alert(`Failed to update material assignment: ${e?.message ?? e}`);
        }
      }

      if (fromProjectId && toProjectId && fromProjectId !== toProjectId) {
        const prevAllocations = materialAllocations;
        const fromQuantity =
          materialAllocations.find(
            (row) =>
              row.material_id === materialId && row.project_id === fromProjectId,
          )?.quantity ?? 0;
        const toQuantity =
          materialAllocations.find(
            (row) =>
              row.material_id === materialId && row.project_id === toProjectId,
          )?.quantity ?? 0;
        if (fromQuantity <= 0) return;

        setMaterialAllocations((prev) => {
          const decremented =
            fromQuantity <= 1
              ? prev.filter(
                  (row) =>
                    !(
                      row.material_id === materialId &&
                      row.project_id === fromProjectId
                    ),
                )
              : prev.map((row) =>
                  row.material_id === materialId &&
                  row.project_id === fromProjectId
                    ? { ...row, quantity: Number(row.quantity ?? 0) - 1 }
                    : row,
                );
          const existingTo = decremented.some(
            (row) =>
              row.material_id === materialId && row.project_id === toProjectId,
          );
          return existingTo
            ? decremented.map((row) =>
                row.material_id === materialId && row.project_id === toProjectId
                  ? { ...row, quantity: Number(row.quantity ?? 0) + 1 }
                  : row,
              )
            : [
                ...decremented,
                { material_id: materialId, project_id: toProjectId, quantity: 1 },
              ];
        });

        try {
          if (fromQuantity <= 1) {
            const { error } = await supabase
              .from("assignment_material_allocations")
              .delete()
              .eq("material_id", materialId)
              .eq("project_id", fromProjectId);
            if (error) throw error;
          } else {
            const { error } = await supabase
              .from("assignment_material_allocations")
              .update({ quantity: fromQuantity - 1 })
              .eq("material_id", materialId)
              .eq("project_id", fromProjectId);
            if (error) throw error;
          }

          const { error } = await supabase
            .from("assignment_material_allocations")
            .upsert({
              material_id: materialId,
              project_id: toProjectId,
              quantity: toQuantity + 1,
            });
          if (error) throw error;
        } catch (e: any) {
          setMaterialAllocations(prevAllocations);
          alert(`Failed to move material: ${e?.message ?? e}`);
        }
      }
      return;
    }

    // ===== EMPLOYEES MODE =====
    if (availableMode === "employees") {
      const employeeId = parsed.employeeId;

      const fromProjectId =
        parsed.kind === "asgn" ? parsed.fromProjectId ?? null : null;

      const toProjectId = toIsAvailable ? null : toColumnId;

      const validation = validateEmployeeDrop({
        employeeColumns,
        employeeId,
        empById,
        projectAssignments,
        projectCaps,
        projects,
        toProjectId,
      });
      if (!validation.allowed) {
        if (validation.alertMessage) {
          alert(validation.alertMessage);
        }
        return;
      }

      const prevAssignments = projectAssignments;
      const prevNotes = assignmentNotes;
      const changeResult = applyEmployeeAssignmentChange({
        assignmentNotes: prevNotes,
        employeeId,
        fromProjectId,
        projectAssignments: prevAssignments,
        toProjectId,
      });

      setProjectAssignments(changeResult.nextAssignments);
      setAssignmentNotes(changeResult.nextNotes);

      const employeeName = empById[employeeId]?.full_name ?? employeeId;
      const fromProjectName = fromProjectId
        ? getProjectName(fromProjectId)
        : "Unassigned";
      const toProjectName = toProjectId
        ? getProjectName(toProjectId)
        : "Unassigned";

      const logEntry: AssignmentLogEntry = {
        id: cryptoRandomId(),
        at: new Date().toISOString(),
        actor,
        targetType: "EMPLOYEE",
        targetId: employeeId,
        targetName: employeeName,
        fromProjectId,
        toProjectId,
        fromProjectName,
        toProjectName,
        source: "local",
      };

      pushLog?.(logEntry);

      try {
        await persistEmployeeAssignment({
          employeeId,
          fromProjectId,
          toProjectId,
          assignmentNotes: prevNotes,
        });
        await persistLog(logEntry);
      } catch (e: any) {
        setProjectAssignments(prevAssignments);
        setAssignmentNotes(prevNotes);

        const msg = e?.message ?? String(e);
        if (isDuplicatePkError(msg)) {
          alert(
            `Failed to persist change: ${msg}\n\n` +
              `Your database table project_assignments still has PRIMARY KEY on employee_id only.\n` +
              `To allow multi-project assignments, change PK to (employee_id, project_id).`,
          );
        } else {
          alert(`Failed to persist change: ${msg}`);
        }
      }
      return;
    }

    // ===== INVENTORY MODE =====
    const prevInventory = inventoryItems;
    const itemId = parsed.employeeId; // equipment id string

    const equipment =
      inventoryItems.find((e: any) => getEquipmentId(e) === String(itemId)) ??
      prevInventory.find((e: any) => getEquipmentId(e) === String(itemId));

    const equipmentName =
      equipment?.full_name ?? equipment?.eqpt_no ?? String(itemId);

    const fromProjectId: string | null = equipment?.project_id
      ? String(equipment.project_id)
      : null;

    const toProjectId: string | null = toIsAvailable ? null : String(toColumnId);

    if ((fromProjectId ?? null) === (toProjectId ?? null)) return;

    const fromProjectName = fromProjectId
      ? getProjectName(fromProjectId)
      : "Unassigned";
    const toProjectName = toProjectId
      ? getProjectName(toProjectId)
      : "Unassigned";

    const logEntry: AssignmentLogEntry = {
      id: cryptoRandomId(),
      at: new Date().toISOString(),
      actor,
      targetType: "EQUIPMENT",
      targetId: String(itemId),
      targetName: equipmentName,
      fromProjectId,
      toProjectId,
      fromProjectName,
      toProjectName,
      source: "local",
    };

    // optimistic UI (OK: update by stable equipment id)
    setInventoryItems((prev: any[]) =>
      prev.map((e) =>
        getEquipmentId(e) === String(itemId)
          ? { ...e, project_id: toProjectId }
          : e,
      ),
    );

    pushLog?.(logEntry);

    try {
      await persistEquipmentAssignment({
        equipmentId: String(itemId),
        toIsAvailable,
        toProjectId,
      });
      await persistLog(logEntry);
    } catch (e: any) {
      setInventoryItems(prevInventory);
      alert(
        `Failed to update equipment assignment: ${e?.message ?? "Unknown error"}`,
      );
    }
  };

  return { onDragEnd };
}
