import React from "react";
import {
  StateBlock,
  StatusBanner,
} from "../../shared/components/AppShellPrimitives";
import {
  formatAt,
  pick,
  renderValueInline,
  sanitizeDisplayText,
  safeStringify,
  type EmployeeSection,
  type PnlChangeLogRow,
} from "./projectManagementPageUtils";

type ProjectManagementLogsDrawerProps = {
  expandedLogIds: Set<string>;
  loading: boolean;
  logs: PnlChangeLogRow[];
  logsEmployeeFilter: string;
  error: string | null;
  visibleEmployees: EmployeeSection[];
  onClose: () => void;
  onRefresh: () => void | Promise<void>;
  onToggleLogDetails: (id: string) => void;
  onLogsEmployeeFilterChange: (value: string) => void;
};

function DiffViewer({ log }: { log: PnlChangeLogRow }) {
  const keys = (log.changed_fields ?? []).slice(0, 200);
  if (!keys.length) return null;

  const before = log.before_values ?? null;
  const after = log.after_values ?? null;

  return (
    <div className="mt-3 rounded-md border bg-slate-50 p-3">
      <div className="mb-2 text-[11px] font-semibold text-slate-700">
        Details (before -&gt; after)
      </div>

      <div className="space-y-2">
        {keys.map((key) => {
          const beforeValue = pick(before, key);
          const afterValue = pick(after, key);

          return (
            <div key={key} className="rounded border bg-white">
              <div className="border-b px-2 py-1 text-[11px] font-semibold text-slate-700">
                {key}
              </div>

              <div className="grid grid-cols-2">
                <div className="p-2">
                  <div className="mb-1 text-[10px] text-slate-500">Before</div>
                  <div className="whitespace-pre-wrap break-words text-[11px] font-mono text-slate-800">
                    {renderValueInline(beforeValue)}
                  </div>
                </div>

                <div className="border-l p-2">
                  <div className="mb-1 text-[10px] text-slate-500">After</div>
                  <div className="whitespace-pre-wrap break-words text-[11px] font-mono text-slate-800">
                    {renderValueInline(afterValue)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-[11px] text-slate-600">
          Raw JSON
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <pre className="max-h-48 overflow-auto rounded border bg-white p-2 text-[10px]">
            {safeStringify(before)}
          </pre>
          <pre className="max-h-48 overflow-auto rounded border bg-white p-2 text-[10px]">
            {safeStringify(after)}
          </pre>
        </div>
      </details>
    </div>
  );
}

export function ProjectManagementLogsDrawer(
  props: ProjectManagementLogsDrawerProps,
) {
  const {
    expandedLogIds,
    loading,
    logs,
    logsEmployeeFilter,
    error,
    visibleEmployees,
    onClose,
    onRefresh,
    onToggleLogDetails,
    onLogsEmployeeFilterChange,
  } = props;

  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onMouseDown={onClose} />
      <div
        className="absolute right-0 top-0 flex h-full w-full max-w-xl flex-col border-l bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-900">
              PNL Change Logs
            </div>
            <div className="mt-0.5 text-[12px] text-slate-600">
              Expand "Details" to see before/after values
            </div>
          </div>
          <button
            className="px-2 text-slate-500 hover:text-slate-700"
            onClick={onClose}
            aria-label="Close"
            type="button"
          >
            x
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="text-[12px] text-slate-600">Filter by employee:</div>
          <select
            className="rounded-md border px-2 py-1 text-[12px] outline-none focus:ring focus:ring-blue-200"
            value={logsEmployeeFilter}
            onChange={(e) => onLogsEmployeeFilterChange(e.target.value)}
          >
            <option value="__all__">All employees</option>
            {visibleEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <div className="m-4">
            <StatusBanner tone="error" className="mb-0 text-xs" actionLabel="Retry" onAction={() => void onRefresh()}>
            {error}
            </StatusBanner>
          </div>
        ) : null}

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="p-4">
              <StateBlock
                title="Loading change logs..."
                detail="Pulling the latest PNL audit trail."
                tone="loading"
              />
            </div>
          ) : logs.length === 0 ? (
            <div className="p-4">
              <StateBlock
                title="No change logs found"
                detail="Try another employee filter or refresh the log feed."
              />
            </div>
          ) : (
            <div className="divide-y">
              {logs.map((log) => {
                const expanded = expandedLogIds.has(log.id);
                const actor =
                  sanitizeDisplayText(
                    log.actor_email ||
                      log.actor_display ||
                      (log.actor_id ? String(log.actor_id) : "Unknown"),
                  );

                return (
                  <div key={log.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900">
                          {sanitizeDisplayText(log.employee_name ?? "Employee")} -{" "}
                          {sanitizeDisplayText(log.action ?? "UPDATE")}
                        </div>
                        <div className="mt-0.5 text-[12px] text-slate-600">
                          {formatAt(log.at)} -{" "}
                          <span className="font-medium">{actor}</span>
                        </div>

                        {log.changed_fields?.length ? (
                          <div className="mt-1 text-[11px] text-slate-500">
                            Fields: {log.changed_fields.join(", ")}
                          </div>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        className="shrink-0 rounded-md border bg-white px-2 py-1 text-[11px] hover:bg-slate-50"
                        onClick={() => onToggleLogDetails(log.id)}
                        title="Toggle before/after diff"
                      >
                        {expanded ? "Hide Details" : "Details"}
                      </button>
                    </div>

                    {expanded ? <DiffViewer log={log} /> : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
          <button
            className="rounded-md border bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50"
            onClick={() => void onRefresh()}
            type="button"
          >
            Refresh
          </button>
          <button
            className="rounded-md bg-[#0a2a5e] px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
