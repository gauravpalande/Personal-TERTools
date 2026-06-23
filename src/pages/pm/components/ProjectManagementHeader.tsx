import { StatusBanner } from "../../shared/components/AppShellPrimitives";

type ProjectManagementHeaderProps = {
  actorEmail: string | null;
  actorId: string | null;
  isAdmin: boolean;
  query: string;
  errorMsg: string | null;
  onRetryLoad: () => void;
  onQueryChange: (value: string) => void;
  onOpenLogs: () => void;
  onLogout: () => void | Promise<void>;
  onOpenCreate: () => void;
};

export function ProjectManagementHeader({
  actorEmail,
  actorId,
  isAdmin,
  query,
  errorMsg,
  onRetryLoad,
  onQueryChange,
  onOpenLogs,
  onLogout,
  onOpenCreate,
}: ProjectManagementHeaderProps) {
  return (
    <div className="border-b px-3 pt-3 pb-3">
      <div className="flex items-center justify-between mb-2 flex-shrink-0">
        <div>
          <h2 className="text-sm md:text-base font-semibold">Project Management</h2>
          <div className="text-xs text-slate-600 mt-0.5">
            Employee PNL sections (restricted by login email)
          </div>

          {actorEmail && (
            <div className="text-[11px] text-slate-500 mt-1">
              Signed in as{" "}
              <span className="font-medium text-slate-700">{actorEmail}</span>
              {isAdmin && (
                <span className="ml-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] text-slate-700 bg-white">
                  Admin
                </span>
              )}
            </div>
          )}

          {actorId && (
            <div className="text-[10px] text-slate-400 mt-0.5">
              User ID: <span className="font-mono">{actorId}</span>
            </div>
          )}
        </div>

        <div className="flex items-end gap-3">
          <button
            className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90"
            onClick={onOpenLogs}
            title="View all edits made on any employee PNL page"
          >
            Change logs
          </button>

          <button
            className="text-xs md:text-sm underline underline-offset-2 hover:opacity-90"
            onClick={() => void onLogout()}
            title="Logout"
          >
            Logout
          </button>

          <div className="w-56">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Search
            </label>
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Type a name..."
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring focus:ring-blue-200"
            />
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="h-[38px] px-3 rounded-md text-sm font-semibold bg-white text-black border border-slate-200 hover:bg-slate-50"
            >
              + Add employee
            </button>
          )}
        </div>
      </div>

      {errorMsg ? (
        <StatusBanner tone="error" className="mb-0 text-xs" actionLabel="Retry" onAction={onRetryLoad}>
          {errorMsg}
        </StatusBanner>
      ) : null}
    </div>
  );
}
