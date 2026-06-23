import React from "react";
import { StateBlock } from "../../shared/components/AppShellPrimitives";
import { ProjectManagementCreateEmployeeModal } from "./ProjectManagementCreateEmployeeModal";
import { ProjectManagementEmployeeCard } from "./ProjectManagementEmployeeCard";
import type {
  EmployeeSection,
  PnlSummary,
} from "./projectManagementPageUtils";

type ProjectManagementEmployeesSectionProps = {
  actorEmailNorm: string;
  deletingId: string | null;
  employeeEmail: string;
  employeeName: string;
  filteredEmployees: EmployeeSection[];
  isAdmin: boolean;
  loading: boolean;
  navyHex: string;
  onCancelCreate: () => void;
  onCreate: () => void;
  onDeleteEmployee: (employee: EmployeeSection) => void;
  onEmployeeEmailChange: (value: string) => void;
  onEmployeeNameChange: (value: string) => void;
  onMessageEmployee: (employee: EmployeeSection) => void;
  onOpenPnl: (employeeId: string) => void;
  onToggleOpen: (employeeId: string) => void;
  openId: string;
  orangeHex: string;
  savingCreate: boolean;
  showCreate: boolean;
  summaryByEmpId: Record<string, PnlSummary | null>;
  summaryLoadingByEmpId: Record<string, boolean>;
};

/**
 * Main PM employee grid and create modal content.
 */
export function ProjectManagementEmployeesSection({
  actorEmailNorm,
  deletingId,
  employeeEmail,
  employeeName,
  filteredEmployees,
  isAdmin,
  loading,
  navyHex,
  onCancelCreate,
  onCreate,
  onDeleteEmployee,
  onEmployeeEmailChange,
  onEmployeeNameChange,
  onMessageEmployee,
  onOpenPnl,
  onToggleOpen,
  openId,
  orangeHex,
  savingCreate,
  showCreate,
  summaryByEmpId,
  summaryLoadingByEmpId,
}: ProjectManagementEmployeesSectionProps) {
  if (loading) {
    return (
      <StateBlock
        title="Loading employee sections..."
        detail="Pulling Project Management sections from the database."
        tone="loading"
      />
    );
  }

  return (
    <>
      <ProjectManagementCreateEmployeeModal
        open={showCreate && isAdmin}
        saving={savingCreate}
        employeeName={employeeName}
        employeeEmail={employeeEmail}
        navyHex={navyHex}
        onEmployeeNameChange={onEmployeeNameChange}
        onEmployeeEmailChange={onEmployeeEmailChange}
        onCancel={onCancelCreate}
        onCreate={onCreate}
      />

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 content-start">
        {filteredEmployees.map((employee) => (
          <ProjectManagementEmployeeCard
            key={employee.id}
            actorEmailNorm={actorEmailNorm}
            emp={employee}
            isAdmin={isAdmin}
            isDeleting={deletingId === employee.id}
            isOpen={openId === employee.id}
            navyHex={navyHex}
            orangeHex={orangeHex}
            summary={summaryByEmpId[employee.id]}
            summaryLoading={!!summaryLoadingByEmpId[employee.id]}
            onDeleteEmployee={onDeleteEmployee}
            onMessageEmployee={onMessageEmployee}
            onOpenPnl={onOpenPnl}
            onToggleOpen={onToggleOpen}
          />
        ))}
      </div>

      {filteredEmployees.length === 0 ? (
        <div className="mt-6">
          <StateBlock
            title="No employee sections found"
            detail="Either no sections exist yet, or this login does not have access to them."
          />
        </div>
      ) : null}
    </>
  );
}
