// pages/paving/utils/pavingRepeat.ts
function parseLocalISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

function toLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isWeekendLocal(d: Date): boolean {
  const dow = d.getDay();
  return dow === 0 || dow === 6;
}

export function getRepeatDates(
  startDateIso: string,
  endDateIso: string,
  skipWeekends: boolean
): string[] {
  if (!startDateIso || !endDateIso) return [];

  const start = parseLocalISO(startDateIso);
  const end = parseLocalISO(endDateIso);

  if (start.getTime() > end.getTime()) return [];

  const out: string[] = [];
  const cur = new Date(start);

  while (cur.getTime() <= end.getTime()) {
    if (!skipWeekends || !isWeekendLocal(cur)) {
      out.push(toLocalISO(cur));
    }
    cur.setDate(cur.getDate() + 1);
  }

  return out;
}
