import { AppDialog } from "../../shared/components/AppShellPrimitives";

type ProjectManagementCreateEmployeeModalProps = {
  open: boolean;
  saving: boolean;
  employeeName: string;
  employeeEmail: string;
  navyHex: string;
  onEmployeeNameChange: (value: string) => void;
  onEmployeeEmailChange: (value: string) => void;
  onCancel: () => void;
  onCreate: () => void | Promise<void>;
};

export function ProjectManagementCreateEmployeeModal({
  open,
  saving,
  employeeName,
  employeeEmail,
  navyHex,
  onEmployeeNameChange,
  onEmployeeEmailChange,
  onCancel,
  onCreate,
}: ProjectManagementCreateEmployeeModalProps) {
  return (
    <AppDialog
      open={open}
      onClose={onCancel}
      title="Create new employee section"
      subtitle="Adds a new employee to pm_employees."
      widthClassName="max-w-md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border bg-white px-3 py-2 text-sm hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onCreate()}
            disabled={!employeeName.trim() || saving}
            className="rounded-md px-3 py-2 text-sm text-white hover:opacity-90 disabled:opacity-60"
            style={{ background: navyHex }}
          >
            {saving ? "Creating..." : "Create section"}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Employee name
            </label>
            <input
              value={employeeName}
              onChange={(e) => onEmployeeNameChange(e.target.value)}
              placeholder="e.g., Maria"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Employee login email (recommended)
            </label>
            <input
              value={employeeEmail}
              onChange={(e) => onEmployeeEmailChange(e.target.value)}
              placeholder="e.g., maria@teroberts.com"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
            />
            <div className="text-[11px] text-slate-500 mt-1">
              Non-admin users can only see a section if this email matches their
              login.
            </div>
          </div>
      </div>
    </AppDialog>
  );
}
