export type ProjectManagementPageProps = {
  actorEmail: string | null;
  actorId: string | null;
};

export type EmployeeSection = {
  id: string;
  name: string;
  email: string | null;
  isActive: boolean;
};

export const PM_ADMIN_EMAILS = new Set<string>([
  "jsolorio@teroberts.com",
  "troberts@teroberts.com",
  "jroberts@teroberts.com",
  "tc@teroberts.com",
]);

export const PM_ALLOWED_EMAILS = new Set<string>([
  "agutierrez@teroberts.com",
  "pa@teroberts.com",
  "pc2@teroberts.com",
  "pe@teroberts.com",
  "bids@teroberts.com",
]);

export const STARTER_EMPLOYEES: Array<{
  full_name: string;
  email: string | null;
}> = [
  { full_name: "Adryan Gutierrez", email: "agutierrez@teroberts.com" },
  { full_name: "Dominick Sandoval", email: "pa@teroberts.com" },
  { full_name: "Erik Strand", email: "pc2@teroberts.com" },
  { full_name: "Inderpal Singh", email: "pe@teroberts.com" },
  { full_name: "Shaylee Barsness", email: "bids@teroberts.com" },
];

export const PNL_RETURN_TO_KEY = "pnl:returnTo";
export const PM_PATH = "/project-management";

export function normalizeEmail(email: string | null | undefined) {
  return (email ?? "").trim().toLowerCase();
}

export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

export function sanitizeDisplayText(value: string, maxLength = 2_000) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, maxLength);
}

export function toNumber(v: unknown) {
  if (v === null || v === undefined || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function toInt(v: unknown) {
  return Math.round(toNumber(v));
}

export function formatMoney(n: number) {
  return n.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function formatPercent(p: number) {
  if (!Number.isFinite(p)) return "0%";
  return `${p.toFixed(1)}%`;
}

export type DbPnlRow = {
  contract_amount?: number | null;
  materials?: number | null;
  labor?: number | null;
  equipment?: number | null;
  trucking?: number | null;
  subcontract?: number | null;
  other?: number | null;
  cors_amount?: number | null;
  total_cors?: number | null;
  job_cost_totals?: number | null;
};

export function calcJobCost(r: DbPnlRow) {
  const explicit = toNumber(r.job_cost_totals);
  if (explicit > 0) return explicit;
  return (
    toNumber(r.materials) +
    toNumber(r.labor) +
    toNumber(r.equipment) +
    toNumber(r.trucking) +
    toNumber(r.subcontract) +
    toNumber(r.other)
  );
}

export function calcMarginPct(r: DbPnlRow) {
  const contract = toNumber(r.contract_amount);
  if (contract <= 0) return 0;
  return ((contract - calcJobCost(r) - toNumber(r.cors_amount)) / contract) * 100;
}

export type PnlSummary = {
  contractTotal: number;
  costTotal?: number;
  corsTotal?: number;
  avgMarginPct?: number;
  rowCount?: number;
  jobCostTotals: number;
  totalCors?: number;
  corsAmount?: number;
  grossProfit: number;
  avgMargin: number;
};

export type PnlChangeLogRow = {
  id: string;
  created_at: string;
  at: string;
  actor_email: string | null;
  actor_display?: string | null;
  actor_id?: string | null;
  action: string;
  table_name: string | null;
  record_id: string | null;
  employee_id: string | null;
  employee_name: string | null;
  field_name: string | null;
  changed_fields?: string[] | null;
  before_values?: Record<string, any> | null;
  after_values?: Record<string, any> | null;
  old_value: any;
  new_value: any;
};

export function formatAt(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function safeStringify(v: any) {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

export function pick(obj: any, key: string) {
  if (!obj || typeof obj !== "object") return undefined;
  return obj[key];
}

export function renderValueInline(v: any) {
  if (v === null || v === undefined) return "-";
  if (typeof v === "string") return v || "-";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  const s = safeStringify(v);
  return s.length > 140 ? `${s.slice(0, 140)}...` : s;
}
