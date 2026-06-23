import type { ZoomLevel } from "./types";

export function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toISODate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = pad2(d.getMonth() + 1);
  const dd = pad2(d.getDate());
  return `${yyyy}-${mm}-${dd}`;
}

export function parseISODate(s: string): Date {
  // safe parse as local date
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}

export function startOfWeek(d: Date): Date {
  // Sunday start
  const x = new Date(d);
  const day = x.getDay(); // 0..6
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function startOfMonth(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), 1);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function endOfMonth(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  x.setHours(0, 0, 0, 0);
  return x;
}

// OK: NEW helper
export function daysInMonth(d: Date): number {
  // day 0 of next month => last day of current month
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function getDefaultDurationDays(zoom: ZoomLevel): number {
  if (zoom === "day") return 1;
  if (zoom === "week") return 7;
  return 30;
}

export function buildTimeColumns(viewStart: Date, viewEnd: Date, zoom: ZoomLevel) {
  // Returns an array of columns with label + start date
  const cols: Array<{ key: string; label: string; start: Date }> = [];
  let cur = new Date(viewStart);

  while (cur <= viewEnd) {
    if (zoom === "month") {
      const s = startOfMonth(cur);
      const key = `${s.getFullYear()}-${pad2(s.getMonth() + 1)}`;
      const label = s.toLocaleString(undefined, { month: "short", year: "numeric" });
      cols.push({ key, label, start: s });
      cur = new Date(s.getFullYear(), s.getMonth() + 1, 1);
      continue;
    }

    if (zoom === "week") {
      const s = startOfWeek(cur);
      const key = `wk-${toISODate(s)}`;
      const end = addDays(s, 6);
      const label = `${s.toLocaleString(undefined, { month: "short" })} ${s.getDate()}-${end.getDate()}`;
      cols.push({ key, label, start: s });
      cur = addDays(s, 7);
      continue;
    }

    // day
    const s = new Date(cur);
    s.setHours(0, 0, 0, 0);
    const key = `d-${toISODate(s)}`;
    const label = `${s.toLocaleString(undefined, { month: "short" })} ${s.getDate()}`;
    cols.push({ key, label, start: s });
    cur = addDays(s, 1);
  }

  return cols;
}
