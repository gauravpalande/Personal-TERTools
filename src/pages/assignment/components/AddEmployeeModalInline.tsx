import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabaseClient";
import { EmployeeForm, EmployeeFormValues } from "./EmployeeForm";
import { EMPLOYEE_FIELDS } from "./employeeFieldConfig";
import type { RoleCode, EmployeeRow } from "./EditEmployeeModal";

/** Re-export RoleCode so AssignmentPage can import from this file */
export type { RoleCode } from "./EditEmployeeModal";

type AddEmployeeModalInlineProps = {
  onClose: () => void;
  onCreated?: (row: EmployeeRow) => void;
  defaultRole?: string;
  open?: boolean;
};

// ----- color helpers -----
function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
function rgbToHex(r: number, g: number, b: number) {
  const to = (x: number) => x.toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}
function randomPleasantHex() {
  const h = Math.floor(Math.random() * 360);
  const s = 70 + Math.random() * 20;
  const l = 42 + Math.random() * 18;

  const sat = s / 100;
  const lig = l / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lig - c / 2;

  let r1 = 0,
    g1 = 0,
    b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const r = Math.round((r1 + m) * 255);
  const g = Math.round((g1 + m) * 255);
  const b = Math.round((b1 + m) * 255);

  return rgbToHex(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
}

const ROLE_CODES = new Set(["PS", "FM", "OP", "PL", "WD", "LAB", "APP", "OTHER"]);

const getDefaultValues = (defaultRole?: string): EmployeeFormValues => {
  const values: EmployeeFormValues = {};
  const role = String(defaultRole ?? "").trim();
  const knownRole = ROLE_CODES.has(role.toUpperCase());

  for (const field of EMPLOYEE_FIELDS) {
    if (field.key === "role_code" && role) {
      values[field.key] = knownRole ? role.toUpperCase() : "OTHER";
    } else if (field.type === "boolean") {
      values[field.key] = false;
    } else {
      values[field.key] = "";
    }
  }

  if (role) values["primary_role"] = role;

  return values;
};

export const AddEmployeeModalInline: React.FC<AddEmployeeModalInlineProps> = ({
  onClose,
  onCreated,
  defaultRole,
  open = true,
}) => {
  const initial = useMemo(() => getDefaultValues(defaultRole), [defaultRole]);
  const [values, setValues] = useState<EmployeeFormValues>(initial);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(getDefaultValues(defaultRole));
      setError(null);
      setIsSubmitting(false);
    }
  }, [open, defaultRole]);

  if (!open) return null;

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    const payload: Record<string, any> = {};
    for (const field of EMPLOYEE_FIELDS) {
      if (field.readOnly) continue;
      if (field.uiOnly) continue;
      const v = values[field.key];
      if (v === "" || typeof v === "undefined") continue;
      payload[field.key] = v;
    }

    const roleCode = (values["role_code"] as RoleCode | "") || "";
    const primaryRoleValue =
      typeof payload.primary_role === "string" ? payload.primary_role.trim() : "";
    const roleToStore =
      primaryRoleValue ||
      roleCode ||
      (payload.role as string) ||
      "";

    const fullName = String(payload.full_name ?? "").trim();
    if (!fullName) {
      setIsSubmitting(false);
      setError("Full Name is required.");
      return;
    }
    if (!roleToStore) {
      setIsSubmitting(false);
      setError("Role is required.");
      return;
    }

    const phone =
      typeof payload.phone === "string" ? payload.phone.trim() : null;
    const designationRaw =
      typeof payload.designation_raw === "string"
        ? payload.designation_raw.trim()
        : null;

    const primaryRole = primaryRoleValue || roleToStore;

    const colorHex = (payload.color_hex as string) || randomPleasantHex();

    const { data, error: rpcError } = await supabase.rpc("create_employee", {
      p_full_name: fullName,
      p_role: roleToStore,
      p_phone: phone || null,
      p_designation_raw: designationRaw || null,
      p_primary_role: primaryRole || null,
      p_color_hex: colorHex,
    });

    setIsSubmitting(false);

    if (rpcError) {
      console.error("[AddEmployeeModalInline] rpc error", rpcError);
      setError(rpcError.message);
      return;
    }

    const row: any = Array.isArray(data) ? data[0] : data;
    if (!row) {
      setError("Employee created, but no data was returned.");
      return;
    }

    row.role_code = row.primary_role || roleCode || row.role || "";

    onCreated?.(row as EmployeeRow);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="flex h-full w-full items-end sm:items-center justify-center p-2 sm:p-4">
        <div
          className={[
            "relative w-full max-w-lg bg-white rounded-lg shadow-lg",
            "max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)]",
            "overflow-hidden flex flex-col min-h-0",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="sticky top-0 z-10 bg-white border-b px-6 py-4">
            <h2 className="text-lg font-semibold">Add Employee</h2>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4 [-webkit-overflow-scrolling:touch]">
            {error && <div className="mb-3 text-sm text-red-600">{error}</div>}
            <EmployeeForm
              values={values}
              onChange={setValues}
              onSubmit={handleSubmit}
              onCancel={onClose}
              submitLabel="Add Employee"
              isSubmitting={isSubmitting}
            />
            <div className="h-2" />
          </div>
        </div>
      </div>
    </div>
  );
};
