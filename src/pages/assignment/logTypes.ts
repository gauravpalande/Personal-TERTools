export type AssignmentLogTargetType = "EMPLOYEE" | "EQUIPMENT" | "PROJECT";

export type AssignmentLogAction =
  | "ASSIGNMENT_CHANGE"
  | "PROJECT_CREATE"
  | "PROJECT_UPDATE"
  | "PROJECT_DELETE"
  | "EMPLOYEE_CREATE"
  | "EMPLOYEE_UPDATE"
  | "EMPLOYEE_DELETE"
  | "EQUIPMENT_CREATE"
  | "EQUIPMENT_UPDATE"
  | "EQUIPMENT_DELETE";

export type AssignmentLogEntry = {
  id: string;
  at: string;
  actor: string | null;

  targetType: AssignmentLogTargetType;
  targetId: string | null;
  targetName: string;

  fromProjectId: string | null;
  toProjectId: string | null;
  fromProjectName: string | null;
  toProjectName: string | null;

  source: "local" | "realtime";

  action?: AssignmentLogAction | null;
  meta?: Record<string, any> | null;
};