import React, { useEffect, useState } from "react";
import { supabase } from "../../../supabaseClient";
import { EmployeeForm, EmployeeFormValues } from "./EmployeeForm";
import { EMPLOYEE_FIELDS } from "./employeeFieldConfig";

export type RoleCode =
  | ""
  | "PS"
  | "FM"
  | "OP"
  | "PL"
  | "WD"
  | "LAB"
  | "APP"
  | "OTHER";

export type EmployeeRow = { id: string } & Record<string, any>;
export type UpdatedEmployee = EmployeeRow;

type EditEmployeeModalProps = {
  employee: EmployeeRow | null;
  onClose: () => void;
  onUpdated?: (updated: UpdatedEmployee) => void;
  onDeleted?: (id: string) => void;
  open?: boolean;
};

const normalizeInitialValues = (employee: EmployeeRow): EmployeeFormValues => {
  const values: EmployeeFormValues = {};

  for (const field of EMPLOYEE_FIELDS) {
    let v = employee[field.key];

    if ((v === undefined || v === null) && field.key === "designation_raw") {
      v = (employee as any).designation ?? (employee as any).role ?? "";
    }

    if ((v === undefined || v === null) && field.key === "primary_role") {
      v = (employee as any).primary_role ?? (employee as any).role ?? "";
    }

    if ((v === undefined || v === null) && field.key === "role_code") {
      v =
        (employee as any).role_code ??
        (employee as any).primary_role ??
        (employee as any).designation_raw ??
        (employee as any).role ??
        "";
    }

    if (field.type === "date" && typeof v === "string" && v) {
      v = v.slice(0, 10);
    }

    if (typeof v === "undefined" || v === null) {
      values[field.key] = field.type === "boolean" ? false : "";
    } else {
      values[field.key] = v;
    }
  }

  return values;
};

export const EditEmployeeModal: React.FC<EditEmployeeModalProps> = ({
  employee,
  onClose,
  onUpdated,
  onDeleted,
  open = true,
}) => {
  const [values, setValues] = useState<EmployeeFormValues>(
    () =>
      (employee ? normalizeInitialValues(employee) : {}) as EmployeeFormValues,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (employee && open) {
      setValues(normalizeInitialValues(employee));
      setError(null);
      setIsSubmitting(false);
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }, [employee, open]);

  if (!open || !employee) return null;

  const displayName = employee.full_name ?? employee.name ?? "";

  const getActorForLogs = async (): Promise<string | null> => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;

      const u = data?.user;
      if (!u) return null;

      return (u.email ?? "").trim() || (u.id ?? "").trim() || null;
    } catch {
      return null;
    }
  };

  const handleSubmit = async () => {
    if (!employee) return;

    setIsSubmitting(true);
    setError(null);

    const payload: Record<string, any> = {};
    for (const field of EMPLOYEE_FIELDS) {
      if (field.readOnly) continue;
      if (field.key === "role_code") continue;
      const v = values[field.key];
      payload[field.key] = v === "" ? null : v;
    }

    const roleCode = (values["role_code"] as RoleCode | "") || "";
    if (roleCode) {
      payload.primary_role = roleCode;
      payload.role = roleCode;
    }

    const { data, error: rpcError } = await supabase.rpc("update_employee", {
      p_id: employee.id,
      p_full_name: payload.full_name ?? null,
      p_role: payload.role ?? null,
      p_phone: payload.phone ?? null,
      p_designation_raw: payload.designation_raw ?? null,
      p_primary_role: payload.primary_role ?? null,
      p_color_hex: payload.color_hex ?? null,
      p_is_available: payload.is_available ?? null,
    });

    setIsSubmitting(false);

    if (rpcError) {
      console.error("[EditEmployeeModal] rpc error", rpcError);
      setError(rpcError.message);
      return;
    }

    const row: any = Array.isArray(data) ? data[0] : data;
    const updatedFromDb: any = row ?? { ...employee, ...payload };

    const roleCodeForUi =
      roleCode ||
      updatedFromDb.primary_role ||
      updatedFromDb.role ||
      (employee as any).role_code ||
      "";

    const updated: UpdatedEmployee = {
      ...employee,
      ...updatedFromDb,
      ...payload,
      role_code: roleCodeForUi,
    };

    onUpdated?.(updated);
    onClose();
  };

  const handleDelete = async () => {
    if (!employee) return;

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setIsDeleting(true);
    setError(null);

    const deletedEmployeeSnapshot = {
      id: employee.id,
      full_name: employee.full_name ?? employee.name ?? "",
      role: (employee as any).role ?? null,
      role_code: (employee as any).role_code ?? null,
      phone: (employee as any).phone ?? null,
      designation: (employee as any).designation ?? null,
      designation_raw: (employee as any).designation_raw ?? null,
      primary_role: (employee as any).primary_role ?? null,
    };

    try {
      const { error: delErr } = await supabase
        .from("employees")
        .delete()
        .eq("id", employee.id);

      if (delErr) throw delErr;

      // write delete log after successful delete
      try {
        const actor = await getActorForLogs();

        const { error: logErr } = await supabase
          .from("assignment_logs")
          .insert({
            at: new Date().toISOString(),
            actor,
            target_type: "EMPLOYEE",
            target_id: employee.id,
            target_name: deletedEmployeeSnapshot.full_name || "Employee",
            from_project_id: null,
            to_project_id: null,
            from_project_name: null,
            to_project_name: null,
            action: "EMPLOYEE_DELETE",
            meta: {
              before: deletedEmployeeSnapshot,
              after: null,
            },
          });

        if (logErr) {
          console.error("[EditEmployeeModal] delete log insert failed", logErr);
        }
      } catch (logErr) {
        console.error("[EditEmployeeModal] delete log error", logErr);
      }

      onDeleted?.(employee.id);
      onClose();
    } catch (e: any) {
      console.error("[EditEmployeeModal] delete failed", e);
      setError(e?.message ?? "Failed to delete employee.");
    } finally {
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  const disableAll = isSubmitting || isDeleting;

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div
        className="absolute inset-0"
        onClick={() => !disableAll && onClose()}
      />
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
            <h2 className="text-lg font-semibold">
              Edit Employee - {displayName}
            </h2>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4 [-webkit-overflow-scrolling:touch]">
            {error && <div className="mb-3 text-sm text-red-600">{error}</div>}
            <EmployeeForm
              values={values}
              onChange={(v) => {
                setValues(v);
                if (confirmDelete) setConfirmDelete(false);
              }}
              onSubmit={handleSubmit}
              onCancel={onClose}
              submitLabel="Save Changes"
              isSubmitting={isSubmitting}
            />
            <div className="h-2" />
          </div>

          <div className="sticky bottom-0 z-10 bg-white border-t px-6 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            <div className="flex items-center justify-start">
              <button
                className={[
                  "rounded border px-3 py-2 text-xs font-semibold",
                  confirmDelete
                    ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                    : "border-red-200 text-red-700 hover:bg-red-50",
                ].join(" ")}
                onClick={handleDelete}
                disabled={disableAll}
              >
                {isDeleting
                  ? "Deleting..."
                  : confirmDelete
                    ? "Confirm Delete"
                    : "Delete"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
