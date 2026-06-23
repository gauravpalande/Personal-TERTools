type PnlReportToolbarProps = {
  employeeName: string;
  errorMsg: string | null;
  onBack: () => void;
  onAddRow: () => void | Promise<void>;
  onDownloadExcel: () => void;
  onLogout: () => void | Promise<void>;
};

export function PnlReportToolbar({
  employeeName,
  errorMsg,
  onBack,
  onAddRow,
  onDownloadExcel,
  onLogout,
}: PnlReportToolbarProps) {
  return (
    <div className="border-b px-4 py-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-900 truncate">
          {employeeName} - PNL Report
        </div>
        <div className="text-xs text-slate-600 mt-0.5">
          Excel-like grid (auto-saves to DB)
        </div>
        {errorMsg && (
          <div className="mt-2 text-xs text-red-700 bg-red-50 border rounded-md px-2 py-1 inline-block">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border px-3 py-2 text-xs font-semibold bg-white hover:bg-slate-50"
        >
          Back
        </button>

        <button
          type="button"
          onClick={() => void onAddRow()}
          className="rounded-md border px-3 py-2 text-xs font-semibold bg-white hover:bg-slate-50"
        >
          + Add row
        </button>

        <button
          type="button"
          onClick={onDownloadExcel}
          className="rounded-md px-3 py-2 text-xs font-semibold text-white"
          style={{ background: "#ff5a00" }}
        >
          Download Excel
        </button>

        <button
          type="button"
          onClick={() => void onLogout()}
          className="rounded-md border px-3 py-2 text-xs font-semibold bg-white hover:bg-slate-50"
          title="Logout"
        >
          Logout
        </button>
      </div>
    </div>
  );
}
