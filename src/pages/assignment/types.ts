// pages/assignment/types.ts
import type { Employee as EmployeeT } from "./components/Column";
import type { RoleCode } from "./components/AddEmployeeModalInline";
import type { ProjectEditable } from "./components/EditProjectModal";

export type Employee = EmployeeT & {
  is_available: boolean;
  designation?: string | null;
  phone?: string | null;
  designation_raw?: string | null;
  primary_role?: string | null;
  role_code?: RoleCode | null;
};

export type EquipmentItem = Employee & {
  eqpt_no?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  make?: string | null;
  model?: string | null;
  license?: string | null;
  serial_number?: string | null;
  vin?: string | null;
  ein?: string | null;
  engine_tier?: string | null;
  purchase_date?: string | null;
  purchase_price?: number | null;
  insured_amount?: number | null;
  purchased_from?: string | null;
  teletrac?: string | null;
  crew?: string | null;
  location?: string | null;
  notes?: string | null;
  model_number?: string | null;
  dashcams?: string | null;

  // equipment assignment (single)
  project_id?: string | null;
};

export type AssignmentInventorySection = {
  id: string;
  section_type: "employees" | "material";
  name: string;
  sort_order?: number | null;
};

export type MaterialItem = {
  id: string;
  section_id: string;
  name: string;
  unit?: string | null;
  notes?: string | null;
  is_available?: boolean;
  quantity_on_hand: number;
};

export type MaterialAllocation = {
  material_id: string;
  project_id: string;
  quantity: number;
};

export type Project = ProjectEditable & {
  capacity: number | null;
  is_archived?: boolean;
  archived_at?: string | null;
  archived_by?: string | null;
};

export type AvailableMode =
  | "employees"
  | "inventory"
  | "materialInventory"
  | "projects";

export type RoleCapacityMap = Record<string, number>;
export type ProjectCaps = Record<string, RoleCapacityMap>;

export type AssignmentPageProps = {
  actor: string | null;
  setSubtitle?: (subtitle: string) => void;
};

export type ProjectAssignmentRow = {
  employee_id: string;
  project_id: string;
  notes: string | null;
};

export type NotesModalState =
  | {
      open: true;
      projectId: string;
      projectName: string;
      employeeId: string;
      employeeName: string;
      initialNote: string;
      draftNote: string;
      saving: boolean;
      error: string | null;
    }
  | { open: false };
