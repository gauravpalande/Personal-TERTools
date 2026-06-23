import { DataTableShell } from "../../shared/components/AppShellPrimitives";
import type { PnlDbRow } from "./pnlReportPageUtils";
import {
  calcJobCost,
  calcMarginPct,
  formatMoney,
  toInt,
  toNumber,
} from "./pnlReportPageUtils";

type Totals = {
  contractTotal: number;
  totalCors: number;
  corsAmtTotal: number;
  jobCostTotal: number;
  avgMargin: number;
};

type PnlReportTableProps = {
  rows: PnlDbRow[];
  totals: Totals;
  onUpdateCell: (rowId: string, patch: Partial<PnlDbRow>) => void;
  onDeleteRow: (rowId: string) => void | Promise<void>;
};

const TEXT_INPUT_CLASS =
  "w-full rounded-md border border-slate-200 px-2 py-1 outline-none focus:ring focus:ring-blue-200";
const NUMBER_INPUT_CLASS =
  "w-full text-right rounded-md border border-slate-200 px-2 py-1 outline-none focus:ring focus:ring-blue-200";

export function PnlReportTable({
  rows,
  totals,
  onUpdateCell,
  onDeleteRow,
}: PnlReportTableProps) {
  return (
    <DataTableShell>
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            <th className="text-left px-2 py-2 w-[110px]">Job Number</th>
            <th className="text-left px-2 py-2 min-w-[420px]">Job Name</th>
            <th className="text-right px-2 py-2 w-[140px]">Contract Amount</th>
            <th className="text-right px-2 py-2 w-[120px]">Materials</th>
            <th className="text-right px-2 py-2 w-[120px]">Labor</th>
            <th className="text-right px-2 py-2 w-[120px]">Equipment</th>
            <th className="text-right px-2 py-2 w-[120px]">Subcontract</th>
            <th className="text-right px-2 py-2 w-[120px]">Other</th>
            <th className="text-right px-2 py-2 w-[95px]">Total CORs</th>
            <th className="text-right px-2 py-2 w-[140px]">CORs Amount</th>
            <th className="text-right px-2 py-2 w-[150px]">Job Cost Totals</th>
            <th className="text-right px-2 py-2 w-[95px]">Margin %</th>
            <th className="text-right px-2 py-2 w-[70px]"></th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => {
            const jobCost = calcJobCost(row);
            const margin = calcMarginPct(row);

            return (
              <tr key={row.id} className="border-t">
                <td className="px-2 py-2">
                  <input
                    value={row.job_number}
                    onChange={(e) =>
                      onUpdateCell(row.id, { job_number: e.target.value })
                    }
                    className={TEXT_INPUT_CLASS}
                  />
                </td>

                <td className="px-2 py-2">
                  <input
                    value={row.job_name}
                    onChange={(e) =>
                      onUpdateCell(row.id, { job_name: e.target.value })
                    }
                    className={TEXT_INPUT_CLASS}
                  />
                </td>

                <PnlNumberCell
                  value={row.contract_amount}
                  onChange={(value) =>
                    onUpdateCell(row.id, { contract_amount: toNumber(value) })
                  }
                />
                <PnlNumberCell
                  value={row.materials}
                  onChange={(value) =>
                    onUpdateCell(row.id, { materials: toNumber(value) })
                  }
                />
                <PnlNumberCell
                  value={row.labor}
                  onChange={(value) =>
                    onUpdateCell(row.id, { labor: toNumber(value) })
                  }
                />
                <PnlNumberCell
                  value={row.equipment}
                  onChange={(value) =>
                    onUpdateCell(row.id, { equipment: toNumber(value) })
                  }
                />
                <PnlNumberCell
                  value={row.subcontract}
                  onChange={(value) =>
                    onUpdateCell(row.id, { subcontract: toNumber(value) })
                  }
                />
                <PnlNumberCell
                  value={row.other}
                  onChange={(value) =>
                    onUpdateCell(row.id, { other: toNumber(value) })
                  }
                />
                <PnlNumberCell
                  value={row.total_cors}
                  inputMode="numeric"
                  onChange={(value) =>
                    onUpdateCell(row.id, { total_cors: toInt(value) })
                  }
                />
                <PnlNumberCell
                  value={row.cors_amount}
                  onChange={(value) =>
                    onUpdateCell(row.id, { cors_amount: toNumber(value) })
                  }
                />

                <td className="px-2 py-2 text-right font-semibold text-slate-900">
                  {formatMoney(jobCost)}
                </td>
                <td className="px-2 py-2 text-right font-semibold text-slate-900">
                  {margin.toFixed(2)}%
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    className="rounded-md border px-2 py-1 text-[11px] bg-white hover:bg-slate-50"
                    onClick={() => void onDeleteRow(row.id)}
                    title="Delete row"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            );
          })}

          <tr className="border-t bg-slate-50">
            <td className="px-2 py-2" />
            <td className="px-2 py-2 font-semibold text-slate-700">TOTALS</td>
            <td className="px-2 py-2 text-right font-semibold text-slate-900">
              {formatMoney(totals.contractTotal)}
            </td>
            <td className="px-2 py-2" />
            <td className="px-2 py-2" />
            <td className="px-2 py-2" />
            <td className="px-2 py-2" />
            <td className="px-2 py-2" />
            <td className="px-2 py-2 text-right font-semibold text-slate-900">
              {totals.totalCors}
            </td>
            <td className="px-2 py-2 text-right font-semibold text-slate-900">
              {formatMoney(totals.corsAmtTotal)}
            </td>
            <td className="px-2 py-2 text-right font-semibold text-slate-900">
              {formatMoney(totals.jobCostTotal)}
            </td>
            <td className="px-2 py-2" />
            <td className="px-2 py-2" />
          </tr>

          <tr className="border-t bg-white">
            <td className="px-2 py-2" />
            <td className="px-2 py-2 font-semibold text-slate-700" colSpan={10}>
              AVERAGE MARGIN %
            </td>
            <td className="px-2 py-2 text-right font-semibold text-slate-900">
              {totals.avgMargin.toFixed(2)}%
            </td>
            <td className="px-2 py-2" />
          </tr>
        </tbody>
      </table>
    </DataTableShell>
  );
}

type PnlNumberCellProps = {
  value: number;
  onChange: (value: string) => void;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
};

function PnlNumberCell({
  value,
  onChange,
  inputMode = "decimal",
}: PnlNumberCellProps) {
  return (
    <td className="px-2 py-2 text-right">
      <input
        type="text"
        inputMode={inputMode}
        value={String(value ?? 0)}
        onChange={(e) => onChange(e.target.value)}
        className={NUMBER_INPUT_CLASS}
      />
    </td>
  );
}
