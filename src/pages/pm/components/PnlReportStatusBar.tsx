type PnlReportStatusBarProps = {
  loading: boolean;
  saving: boolean;
  contractTotal: string;
  jobCostTotal: string;
  avgMargin: string;
};

export function PnlReportStatusBar({
  loading,
  saving,
  contractTotal,
  jobCostTotal,
  avgMargin,
}: PnlReportStatusBarProps) {
  return (
    <div className="px-4 py-2 border-b text-[11px] text-slate-600 flex items-center justify-between">
      <div>
        {loading ? "Loading..." : "Ready"}
        {saving ? (
          <span className="ml-2 text-slate-500">Saving...</span>
        ) : (
          <span className="ml-2 text-slate-400">Saved</span>
        )}
      </div>

      <div className="flex gap-3">
        <div className="text-slate-600">
          <span className="font-semibold">Contract Total:</span> {contractTotal}
        </div>
        <div className="text-slate-600">
          <span className="font-semibold">Job Cost Totals:</span> {jobCostTotal}
        </div>
        <div className="text-slate-600">
          <span className="font-semibold">Avg Margin:</span> {avgMargin}
        </div>
      </div>
    </div>
  );
}
