import { cryptoRandomId } from "../../shared/utils/id";

export type PnlReportPageProps = {
  setSubtitle?: (s: string) => void;
  actorEmail?: string | null;
  actorId?: string | null;
};

export type PnlDbRow = {
  id: string;
  employee_id: string;
  row_order: number;
  job_number: string;
  job_name: string;
  contract_amount: number;
  materials: number;
  labor: number;
  equipment: number;
  subcontract: number;
  other: number;
  total_cors: number;
  cors_amount: number;
};

export const PNL_RETURN_TO_KEY = "pnl:returnTo";
export const PM_PATH = "/project-management";

export function toNumber(v: unknown) {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = String(v ?? "").replace(/,/g, "").trim();
  if (!s) return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function toInt(v: unknown) {
  const n = Math.round(toNumber(v));
  return Number.isFinite(n) ? n : 0;
}

export function formatMoney(n: number) {
  const v = Number.isFinite(n) ? n : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(v);
  } catch {
    return `$${v.toFixed(2)}`;
  }
}

export function calcJobCost(r: PnlDbRow) {
  return (
    (r.materials || 0) +
    (r.labor || 0) +
    (r.equipment || 0) +
    (r.subcontract || 0) +
    (r.other || 0) +
    (r.cors_amount || 0)
  );
}

export function calcMarginPct(r: PnlDbRow) {
  const contract = r.contract_amount || 0;
  if (!contract) return 0;
  const cost = calcJobCost(r);
  return ((contract - cost) / contract) * 100;
}

export function buildTemporaryPnlRowId() {
  return `tmp_${cryptoRandomId()}`;
}

export function blankRow(employeeId: string, order: number): PnlDbRow {
  return {
    id: buildTemporaryPnlRowId(),
    employee_id: employeeId,
    row_order: order,
    job_number: "",
    job_name: "",
    contract_amount: 0,
    materials: 0,
    labor: 0,
    equipment: 0,
    subcontract: 0,
    other: 0,
    total_cors: 0,
    cors_amount: 0,
  };
}

export function applyPnlRowPatch(
  rows: PnlDbRow[],
  rowId: string,
  patch: Partial<PnlDbRow>,
) {
  return rows.map((row) => (row.id === rowId ? { ...row, ...patch } : row));
}

export function removePnlRow(
  rows: PnlDbRow[],
  rowId: string,
  employeeId: string,
) {
  const nextRows = rows.filter((row) => row.id !== rowId);
  return nextRows.length ? nextRows : [blankRow(employeeId, 0)];
}

export function normalizeRow(r: any): PnlDbRow {
  return {
    id: String(r.id),
    employee_id: String(r.employee_id),
    row_order: toInt(r.row_order),
    job_number: String(r.job_number ?? ""),
    job_name: String(r.job_name ?? ""),
    contract_amount: toNumber(r.contract_amount),
    materials: toNumber(r.materials),
    labor: toNumber(r.labor),
    equipment: toNumber(r.equipment),
    subcontract: toNumber(r.subcontract),
    other: toNumber(r.other),
    total_cors: toInt(r.total_cors),
    cors_amount: toNumber(r.cors_amount),
  };
}

export function sanitizeReturnTo(raw: unknown) {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return "";
  if (!s.startsWith("/")) return "";
  if (s.startsWith("/pnl")) return "";
  return s;
}

export function isUuid(s: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    s,
  );
}
