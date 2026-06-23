// pages/assignment/hooks/useProjectSms.ts
import { useCallback, useState } from "react";
import { supabase } from "../../../supabaseClient";
import { normalizeUsPhone } from "./projectSmsUtils";

type AvailableMode = "employees" | "inventory" | "projects";

type EmployeeLike = {
  id: string;
  full_name?: string | null;
  phone?: string | null;
};

type EmployeeColumns = Record<string, EmployeeLike[] | undefined>;

/**
 * Sends project assignment SMS messages for the employees currently assigned
 * to a project column.
 */
export function useProjectSms(
  availableMode: AvailableMode,
  employeeColumns: EmployeeColumns,
) {
  const [smsError, setSmsError] = useState<string | null>(null);
  const [smsSendingProjectId, setSmsSendingProjectId] = useState<string | null>(
    null,
  );

  const handleSendProjectSms = useCallback(
    async (projectId: string) => {
      setSmsError(null);

      if (availableMode !== "employees") {
        setSmsError("SMS can only be sent from the Employees view.");
        return;
      }

      const employees = employeeColumns[projectId] ?? [];
      if (employees.length === 0) {
        setSmsError("No employees found on this project to message.");
        return;
      }

      const recipients = employees
        .map((employee) => {
          const phone = normalizeUsPhone(employee.phone);
          if (!phone) return null;

          return {
            id: employee.id,
            name: employee.full_name ?? "Unknown",
            phone,
          };
        })
        .filter((x): x is { id: string; name: string; phone: string } => !!x);

      if (recipients.length === 0) {
        setSmsError("No employees on this project have a valid phone number.");
        return;
      }

      setSmsSendingProjectId(projectId);

      try {
        const { error } = await supabase.functions.invoke(
          "send_project_sms",
          {
            body: {
              projectId,
              recipients,
            },
          },
        );

        if (error) {
          console.error("[SMS] Edge function error", error);
          setSmsError(error.message || "Failed to send SMS. Please check logs.");
          return;
        }
      } catch (e: any) {
        console.error("[SMS] invoke error", e);
        setSmsError(e?.message || "Failed to send SMS due to an unexpected error.");
      } finally {
        setSmsSendingProjectId(null);
      }
    },
    [availableMode, employeeColumns],
  );

  return {
    smsError,
    smsSendingProjectId,
    handleSendProjectSms,
  };
}
