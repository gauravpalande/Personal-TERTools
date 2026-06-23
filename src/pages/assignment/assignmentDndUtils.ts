import { noteKey } from "./utils";
import { normRole } from "./utils/assignmentHelpers";
import type {
  Employee,
  Project,
  ProjectAssignmentRow,
  ProjectCaps,
} from "./types";

type EmployeeDropGuardArgs = {
  employeeColumns: Record<string, Employee[]>;
  employeeId: string;
  empById: Record<string, Employee>;
  projectAssignments: ProjectAssignmentRow[];
  projectCaps: ProjectCaps;
  projects: Project[];
  toProjectId: string | null;
};

export type EmployeeDropGuardResult =
  | { allowed: true }
  | { allowed: false; alertMessage?: string };

type ApplyEmployeeAssignmentArgs = {
  assignmentNotes: Record<string, string>;
  employeeId: string;
  fromProjectId: string | null;
  projectAssignments: ProjectAssignmentRow[];
  toProjectId: string | null;
};

export type EmployeeAssignmentChangeResult = {
  nextAssignments: ProjectAssignmentRow[];
  nextNotes: Record<string, string>;
};

/**
 * Validates whether an employee can be dropped into a target project column.
 */
export function validateEmployeeDrop({
  employeeColumns,
  employeeId,
  empById,
  projectAssignments,
  projectCaps,
  projects,
  toProjectId,
}: EmployeeDropGuardArgs): EmployeeDropGuardResult {
  if (!toProjectId) {
    return { allowed: true };
  }

  const alreadyAssigned = projectAssignments.some(
    (row) => row.employee_id === employeeId && row.project_id === toProjectId,
  );
  if (alreadyAssigned) {
    return { allowed: false };
  }

  const destProject = projects.find((project) => project.id === toProjectId);
  if (!destProject) {
    return { allowed: true };
  }

  const employee = empById[employeeId];
  const roleCode = normRole(
    employee?.role ??
      (employee as { designation?: string })?.designation ??
      employee?.primary_role ??
      (employee as { designation_raw?: string })?.designation_raw,
  );
  const cap = projectCaps[toProjectId]?.[roleCode];

  if (typeof cap !== "number") {
    return { allowed: true };
  }

  const currentCountForRole = (employeeColumns[toProjectId] ?? []).filter(
    (item) =>
      normRole(
        item.role ??
          (item as { designation?: string })?.designation ??
          (item as { primary_role?: string })?.primary_role ??
          (item as { designation_raw?: string })?.designation_raw,
      ) === roleCode,
  ).length;

  if (currentCountForRole >= cap) {
    return {
      allowed: false,
      alertMessage: `"${destProject.name}" is at full capacity for ${roleCode} (${cap}).`,
    };
  }

  return { allowed: true };
}

/**
 * Applies an employee drag/drop move to assignments and notes.
 */
export function applyEmployeeAssignmentChange({
  assignmentNotes,
  employeeId,
  fromProjectId,
  projectAssignments,
  toProjectId,
}: ApplyEmployeeAssignmentArgs): EmployeeAssignmentChangeResult {
  let nextAssignments = projectAssignments;
  const nextNotes = { ...assignmentNotes };

  if (fromProjectId) {
    nextAssignments = nextAssignments.filter(
      (row) =>
        !(
          row.employee_id === employeeId && row.project_id === fromProjectId
        ),
    );
  }

  if (toProjectId) {
    const exists = nextAssignments.some(
      (row) => row.employee_id === employeeId && row.project_id === toProjectId,
    );
    if (!exists) {
      const key = noteKey(toProjectId, employeeId);
      const note = (assignmentNotes[key] ?? "").trim();
      nextAssignments = [
        ...nextAssignments,
        {
          employee_id: employeeId,
          project_id: toProjectId,
          notes: note || null,
        },
      ];
    }
  } else if (fromProjectId) {
    delete nextNotes[noteKey(fromProjectId, employeeId)];
  }

  return {
    nextAssignments,
    nextNotes,
  };
}
