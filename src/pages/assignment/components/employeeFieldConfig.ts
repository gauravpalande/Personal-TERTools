// components/employeeFieldConfig.ts
export type EmployeeFieldType = "text" | "number" | "date" | "boolean" | "select";

export type EmployeeFieldConfig = {
  key: string;
  label: string;
  type: EmployeeFieldType;
  options?: { value: string; label: string }[];
  readOnly?: boolean;
  placeholder?: string;
  /** UI-only fields should not be written directly to DB */
  uiOnly?: boolean;
};

export const EMPLOYEE_FIELDS: EmployeeFieldConfig[] = [
  {
    key: "full_name",
    label: "Full Name",
    type: "text",
    placeholder: "Full name",
  },
  {
    key: "role_code",
    label: "Role",
    type: "select",
    uiOnly: true, // OK: UI-only: DO NOT write to DB as role_code
    options: [
      { value: "PS", label: "PS - Superintendent" },
      { value: "FM", label: "FM - Foreman" },
      { value: "OP", label: "OP - Operator / Driver" },
      { value: "PL", label: "PL - Pipe Layer" },
      { value: "WD", label: "WD - Welder" },
      { value: "LAB", label: "LAB - Laborer" },

      // OK: NEW
      { value: "APP", label: "APP - Apprentice" },

      { value: "OTHER", label: "OTHER - Other" },
    ],
  },
  {
    key: "phone",
    label: "Phone",
    type: "text",
    placeholder: "Phone number",
  },
  {
    key: "designation_raw",
    label: "Designation (raw)",
    type: "text",
    placeholder: "Raw designation from import",
  },
  {
    key: "primary_role",
    label: "Primary Role",
    type: "text",
    placeholder: "Primary role",
  },
];
