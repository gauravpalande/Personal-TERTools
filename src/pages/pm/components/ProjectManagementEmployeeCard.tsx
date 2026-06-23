import React from "react";
import { DeleteIconButton } from "../../shared/components/DeleteIconButton";
import {
  formatMoney,
  formatPercent,
  type EmployeeSection,
  type PnlSummary,
} from "./projectManagementPageUtils";

type ProjectManagementEmployeeCardProps = {
  actorEmailNorm: string;
  emp: EmployeeSection;
  isAdmin: boolean;
  isDeleting: boolean;
  isOpen: boolean;
  navyHex: string;
  orangeHex: string;
  summary: PnlSummary | null | undefined;
  summaryLoading: boolean;
  onDeleteEmployee: (emp: EmployeeSection) => void | Promise<void>;
  onMessageEmployee: (emp: EmployeeSection) => void;
  onOpenPnl: (employeeId: string) => void;
  onToggleOpen: (employeeId: string) => void;
};

function MessageButton(props: {
  disabled?: boolean;
  title: string;
  onClick: () => void;
  sending?: boolean;
}) {
  const { disabled, title, onClick, sending } = props;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center rounded-md border px-2 py-1 text-[11px] md:text-xs ${
        disabled
          ? "cursor-not-allowed border-gray-300 bg-gray-200 text-gray-400"
          : "border-gray-300 bg-white text-[#0a2a5e] hover:bg-blue-50"
      }`}
    >
      <svg viewBox="0 0 24 24" className="mr-1 h-4 w-4" aria-hidden="true">
        <path
          d="M4 5h16a1 1 0 0 1 1 1v10.5a1 1 0 0 1-1.6.8L15 14H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
      {sending ? "Sending..." : "Message"}
    </button>
  );
}

function EmployeePnlSummary(props: {
  emp: EmployeeSection;
  loading: boolean;
  summary: PnlSummary | null | undefined;
  onOpenPnl: (employeeId: string) => void;
}) {
  const { emp, loading, summary, onOpenPnl } = props;

  return (
    <div className="mt-3 border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-900">
            {emp.name} - PNL Summary
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {loading ? "Loading from DB..." : "Pulled from DB (pm_pnl_rows)"}
          </div>
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-1 text-[11px] text-[#0a2a5e] hover:bg-blue-50 md:text-xs"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPnl(emp.id);
          }}
          title="Open full PNL page"
        >
          Open PNL
        </button>
      </div>

      {summary ? (
        <div className="mt-3 grid grid-cols-4 gap-2">
          <div className="rounded-md border bg-slate-50 p-2">
            <div className="text-[11px] text-slate-600">Contract Total</div>
            <div className="text-sm font-semibold text-slate-900">
              {formatMoney(summary.contractTotal)}
            </div>
          </div>
          <div className="rounded-md border bg-slate-50 p-2">
            <div className="text-[11px] text-slate-600">Job Cost Totals</div>
            <div className="text-sm font-semibold text-slate-900">
              {formatMoney(summary.jobCostTotals)}
            </div>
          </div>
          <div className="rounded-md border bg-slate-50 p-2">
            <div className="text-[11px] text-slate-600">Gross Profit</div>
            <div className="text-sm font-semibold text-slate-900">
              {formatMoney(summary.grossProfit)}
            </div>
          </div>
          <div className="rounded-md border bg-slate-50 p-2">
            <div className="text-[11px] text-slate-600">Average Margin %</div>
            <div className="text-sm font-semibold text-slate-900">
              {formatPercent(summary.avgMargin)}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 text-xs text-slate-600">
          {loading
            ? "Loading..."
            : "No PNL rows found yet. Click \"Open PNL Report\" to start entering data."}
        </div>
      )}
    </div>
  );
}

export function ProjectManagementEmployeeCard(
  props: ProjectManagementEmployeeCardProps,
) {
  const {
    actorEmailNorm,
    emp,
    isAdmin,
    isDeleting,
    isOpen,
    navyHex,
    orangeHex,
    summary,
    summaryLoading,
    onDeleteEmployee,
    onMessageEmployee,
    onOpenPnl,
    onToggleOpen,
  } = props;

  const canSend = !!emp.email;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div
        className="flex items-center justify-between px-3 py-2"
        style={{ background: navyHex }}
      >
        <button
          type="button"
          onClick={() => onToggleOpen(emp.id)}
          className="truncate text-left text-sm font-semibold text-white"
          title={emp.name}
        >
          {emp.name}
        </button>

        <div className="flex items-center gap-2">
          <DeleteIconButton
            ariaLabel={isAdmin ? "Delete employee section" : "Admins only"}
            disabled={!isAdmin || isDeleting}
            onClick={(e) => {
              e.stopPropagation();
              if (!isAdmin || isDeleting) return;
              void onDeleteEmployee(emp);
            }}
          />

          <MessageButton
            disabled={!canSend}
            title={canSend ? "Send message" : "No email set for this employee"}
            onClick={() => onMessageEmployee(emp)}
          />
        </div>
      </div>

      <div className="p-3" style={{ background: navyHex }}>
        <div className="border border-slate-200 bg-white p-4">
          <div className="text-center text-base font-semibold text-slate-900">
            PNL Reports
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <div className="text-xs font-medium text-slate-700">Email</div>
              <div className="mt-1 flex items-center justify-between">
                <div className="text-sm text-slate-900">
                  {actorEmailNorm || "-"}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700">
                Section Access
              </div>
              <div className="mt-1 flex h-10 w-full items-center justify-between border border-slate-300 bg-white px-3">
                <div className="truncate pr-2 text-sm text-slate-600">
                  {emp.email
                    ? `Restricted to: ${emp.email}`
                    : "Admin-only (email not set)"}
                </div>
                <div className="text-slate-500">Eye</div>
              </div>
            </div>

            <button
              type="button"
              className="h-10 w-full font-semibold text-white"
              style={{ background: orangeHex }}
              onClick={(e) => {
                e.stopPropagation();
                onOpenPnl(emp.id);
              }}
            >
              Open PNL Report
            </button>

            <div className="text-center text-[11px] text-slate-500">
              {isOpen ? "Summary expanded below" : "Click employee name to expand"}
            </div>
          </div>
        </div>

        {isOpen ? (
          <EmployeePnlSummary
            emp={emp}
            loading={summaryLoading}
            summary={summary}
            onOpenPnl={onOpenPnl}
          />
        ) : null}
      </div>
    </div>
  );
}
