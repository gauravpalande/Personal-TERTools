// pages/pm/utils/pnlMath.ts

export function toNum(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

export function formatMoney(n: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatPct(n: number): string {
  return `${n.toFixed(2)}%`;
}

/**
 * Matches your Excel margin formula:
 * =IFERROR(((C+J-K)/(C+J))*100,0)
 */
export function marginPercent(contractAmount: number, corsAmount: number, jobCostTotals: number): number {
  const revenue = contractAmount + corsAmount;
  if (!revenue) return 0;
  return ((revenue - jobCostTotals) / revenue) * 100;
}
