// importExcel.ts
import * as XLSX from "xlsx";

export type ParsedEmployeeAssignment = {
  name: string;
  pg: string | null;

  /** total hours from the sheet (TOTAL HOURS). null if not found */
  totalHours: number | null;

  /** true when employee is OUT/FMLA/VAC/OFF/DISABILITY etc for the whole week (and has no jobs) */
  skipped: boolean;

  /**
   * true when TOTAL HOURS > 0 but we could not parse any job numbers.
   * Example: "8 8 8 8 8" with no job tokens. Keep employee unassigned.
   */
  noValidJobsButHasHours: boolean;

  /** job numbers on the last working day (Sat->Fri->Thu->...) */
  lastDayJobs: string[];

  /** sum of hours per job number across the week */
  weekHoursByJobNo: Record<string, number>;

  /** excel fallback choice: job(s) with max weekly hours (tie -> both) */
  chosenJobs: string[];
};

const DAY_HEADERS = ["SUN", "MON", "TUES", "WED", "THURS", "FRI", "SAT"] as const;

function toStr(v: unknown): string {
  return String(v ?? "").trim();
}

function toNum(v: unknown): number {
  const n = typeof v === "number" ? v : Number(String(v ?? "").trim());
  return Number.isFinite(n) ? n : 0;
}

/**
 * Normalize job numbers found in Excel.
 * Handles:
 *  - "6140-0"
 *  - "6140 - 0"
 *  - "  5748 "
 */
function normalizeJobNo(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  return s.replace(/\s*-\s*/g, "-");
}

function isHourToken(t: string): boolean {
  return /^\d+(\.\d+)?$/.test(t);
}

/**
 * Job number token:
 * - 3-6 digits optionally with "-<digits>"
 * Examples: "5748", "6366", "6140-0", "070123"
 */
function isJobToken(t: string): boolean {
  return /^\d{3,6}(-\d+)?$/.test(normalizeJobNo(t));
}

function looksLikeNumericHoursOnlyCell(t: string): boolean {
  const s = toStr(t);
  return !!s && /^-?\d+(\.\d+)?$/.test(s);
}

function extractPotentialJobTokens(raw: string): string[] {
  const matches = toStr(raw).match(/\d{3,6}(?:-\d+)?/g) ?? [];
  const normalized = matches.map((token) => normalizeJobNo(token)).filter(Boolean);
  return Array.from(new Set(normalized));
}

function parseHoursDashJobPairs(raw: string): Array<{ hours: number; jobNo: string }> {
  const text = toStr(raw);
  if (!text) return [];

  const pairs: Array<{ hours: number; jobNo: string }> = [];
  const regex = /(\d+(?:\.\d+)?)\s*-\s*(\d{3,6}(?:-\d+)?)/g;

  for (const match of text.matchAll(regex)) {
    const hours = toNum(match[1]);
    const jobNo = normalizeJobNo(match[2] ?? "");
    if (hours > 0 && isJobToken(jobNo)) {
      pairs.push({ hours, jobNo });
    }
  }

  return pairs;
}

function containsSkipKeyword(s: string): boolean {
  const u = (s ?? "").toUpperCase();

  return (
    u.includes("OUT") ||
    u.includes("FMLA") ||
    u.includes("VAC") ||
    u.includes("SICK") ||
    u.includes("HOL") ||
    u.includes("BEREAV") ||
    u.includes("JURY") ||
    u.includes("UNASSIGNED") ||
    u.includes("OFF") ||
    u.includes("DISABILITY") ||
    u.includes("DISAB") ||
    u.includes("LOA") ||
    u.includes("LEAVE")
  );
}

/**
 * Parse a day cell that may contain:
 * "9 OE 6295"
 * "4 6140-1 (6241)"
 * "12.5 OE 6295"
 * "X"
 *
 * OK: FIX:
 * If the cell contains OFF/SICK/VAC/OUT/etc, treat it as non-working
 * and DO NOT parse any jobs from it. This prevents sick-time rows from
 * accidentally assigning employees to a project (ex: Eric Ambriz -> 6365).
 */
function parseDayCellToPairs(
  cell: unknown,
): Array<{ hours: number; jobNo: string }> {
  const s = toStr(cell);
  if (!s) return [];

  const normalized = s
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Ignore placeholder X (non-working marker, not a job)
  if (!normalized || normalized.toUpperCase() === "X") return [];

  // OK: NEW: If day cell contains skip keywords, do not parse job tokens
  // Examples: "OFF/USE SICK", "SICK 8 6365", "VACATION", "OUT", etc.
  if (containsSkipKeyword(normalized)) return [];

  const tokens = normalized.split(" ").filter(Boolean);
  const pairs: Array<{ hours: number; jobNo: string }> = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];

    if (!isHourToken(tok)) continue;

    const hours = toNum(tok);
    if (hours <= 0) continue;

    // Look ahead for the next job token
    let job: string | null = null;
    for (let j = i + 1; j < tokens.length; j++) {
      const cand = normalizeJobNo(tokens[j]);
      if (isJobToken(cand)) {
        job = cand;
        i = j; // advance to job token
        break;
      }
    }

    if (job) pairs.push({ hours, jobNo: job });
  }

  return pairs;
}

function parseSplitDayCellsToPairs(
  jobCell: unknown,
  hoursCell: unknown,
): Array<{ hours: number; jobNo: string }> {
  const jobText = toStr(jobCell);
  const hoursText = toStr(hoursCell);
  if (!jobText || !hoursText) return [];

  if (containsSkipKeyword(jobText) || containsSkipKeyword(hoursText)) return [];
  if (!looksLikeNumericHoursOnlyCell(hoursText)) return [];

  const explicitPairs = parseHoursDashJobPairs(jobText);
  if (explicitPairs.length > 0) return explicitPairs;

  const totalHours = toNum(hoursText);
  if (totalHours <= 0) return [];

  const jobTokens = extractPotentialJobTokens(jobText).filter(isJobToken);
  if (jobTokens.length === 1) {
    return [{ hours: totalHours, jobNo: jobTokens[0] }];
  }

  return [];
}

function isAllWeekXOrSkip(dayCellTexts: Array<string>): boolean {
  // whole-week unavailable if we have at least 5 filled day cells and ALL are X/skip markers
  let considered = 0;
  let nonWorking = 0;

  for (const raw of dayCellTexts) {
    const t = toStr(raw);
    if (!t) continue;

    considered++;
    const u = t.toUpperCase();
    if (u === "X" || containsSkipKeyword(u)) nonWorking++;
  }

  return considered >= 5 && nonWorking === considered;
}

function rowHasPotentialJobReferences(
  row: unknown[],
  dayIdx: Record<(typeof DAY_HEADERS)[number], number>,
): boolean {
  return DAY_HEADERS.some((d) => {
    const idx = dayIdx[d];
    if (idx == null || idx < 0) return false;

    const text = toStr(row[idx]);
    if (!text) return false;
    if (containsSkipKeyword(text)) return false;

    const explicitPairs = parseHoursDashJobPairs(text);
    if (explicitPairs.length > 0) return true;

    const jobTokens = extractPotentialJobTokens(text).filter(isJobToken);
    if (jobTokens.length > 0) return true;

    if (looksLikeNumericHoursOnlyCell(text)) return false;
    return false;
  });
}

/**
 * Find the best sheet:
 * pick the first sheet that has a row containing NAME + PG + at least MON/FRI
 */
function pickBestSheet(workbook: XLSX.WorkBook): XLSX.WorkSheet {
  const sheetNames = workbook.SheetNames ?? [];
  for (const name of sheetNames) {
    const ws = workbook.Sheets[name];
    if (!ws) continue;

    const rows = XLSX.utils.sheet_to_json(ws, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    }) as unknown[][];

    for (const r of rows.slice(0, 20)) {
      const row = r.map((x) => toStr(x).toUpperCase());
      const hasName = row.includes("NAME");
      const hasPg = row.includes("PG");
      const hasMon = row.includes("MON");
      const hasFri = row.includes("FRI");
      if (hasName && hasPg && (hasMon || hasFri)) return ws;
    }
  }

  return workbook.Sheets[sheetNames[0]];
}

function findHeaderRow(rows: unknown[][]): number {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const row = rows[i].map((x) => toStr(x).toUpperCase());
    const hasName = row.includes("NAME");
    const hasPg = row.includes("PG");
    const dayCount = DAY_HEADERS.filter((d) => row.includes(d)).length;
    if (hasName && hasPg && dayCount >= 3) return i;
  }
  return -1;
}

function indexOfHeader(row: unknown[], header: string): number {
  const up = row.map((x) => toStr(x).toUpperCase());
  return up.indexOf(header.toUpperCase());
}

function getDayColumnIndexes(
  headerRow: unknown[],
): Record<(typeof DAY_HEADERS)[number], number> {
  const out: any = {};
  for (const d of DAY_HEADERS) out[d] = indexOfHeader(headerRow, d);
  return out;
}

function findTotalHoursColumn(headerRow: unknown[]): number {
  // Common header formats: "TOTAL", "TOTAL HOURS", "TOTAL\nHOURS"
  const up = headerRow.map((x) => toStr(x).toUpperCase());

  // direct match first
  let idx = up.findIndex((h) => h === "TOTAL HOURS" || h === "TOTAL");
  if (idx >= 0) return idx;

  // contains both words
  idx = up.findIndex((h) => h.includes("TOTAL") && h.includes("HOUR"));
  if (idx >= 0) return idx;

  return -1;
}

function chooseMaxHoursJobs(weekHoursByJobNo: Record<string, number>): string[] {
  const entries = Object.entries(weekHoursByJobNo)
    .map(([jobNo, hours]) => ({ jobNo, hours: toNum(hours) }))
    .filter((x) => x.jobNo && x.hours > 0);

  if (entries.length === 0) return [];

  let max = -Infinity;
  for (const e of entries) max = Math.max(max, e.hours);

  return entries.filter((e) => e.hours === max).map((e) => e.jobNo);
}

function computeLastDayJobs(
  dayPairsByDay: Record<string, Array<{ hours: number; jobNo: string }>>,
): string[] {
  const scanOrder = ["SAT", "FRI", "THURS", "WED", "TUES", "MON", "SUN"] as const;

  for (const d of scanOrder) {
    const pairs = dayPairsByDay[d] ?? [];
    const jobs = Array.from(new Set(pairs.map((p) => p.jobNo).filter(Boolean)));
    if (jobs.length > 0) return jobs;
  }
  return [];
}

export function parseAssignmentExcelRows(
  rows: unknown[][],
): ParsedEmployeeAssignment[] {
  const headerIdx = findHeaderRow(rows);
  if (headerIdx < 0) {
    throw new Error(
      "Could not find header row containing NAME / PG / day columns (MON/FRI/etc).",
    );
  }

  const headerRow = rows[headerIdx] ?? [];
  const nameIdx = indexOfHeader(headerRow, "NAME");
  const pgIdx = indexOfHeader(headerRow, "PG");
  const dayIdx = getDayColumnIndexes(headerRow);
  const totalIdx = findTotalHoursColumn(headerRow);

  if (nameIdx < 0) throw new Error("Excel import: NAME column not found.");
  if (pgIdx < 0) throw new Error("Excel import: PG column not found.");

  const out: ParsedEmployeeAssignment[] = [];
  let pendingJobRow: unknown[] | null = null;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const name = toStr(row[nameIdx]);
    const pgRaw = toStr(row[pgIdx]);

    if (!name || name.toUpperCase() === "NAME") {
      if (!pgRaw && rowHasPotentialJobReferences(row, dayIdx)) {
        pendingJobRow = row;
      }
      continue;
    }

    const pg = pgRaw ? pgRaw : null;
    const companionJobRow =
      pendingJobRow && rowHasPotentialJobReferences(pendingJobRow, dayIdx)
        ? pendingJobRow
        : null;
    pendingJobRow = null;

    const totalHoursRaw = totalIdx >= 0 ? row[totalIdx] : null;
    const totalHours = totalIdx >= 0 ? toNum(totalHoursRaw) : null;

    const dayPairsByDay: Record<string, Array<{ hours: number; jobNo: string }>> =
      {};
    const weekHoursByJobNo: Record<string, number> = {};

    let sawAnyJob = false;

    const nameHasSkip = containsSkipKeyword(name);
    const pgHasSkip = pgRaw ? containsSkipKeyword(pgRaw) : false;

    const dayCellTexts: string[] = [];

    for (const d of DAY_HEADERS) {
      const c = dayIdx[d];
      if (c == null || c < 0) continue;

      const cell = row[c];
      const cellStr = toStr(cell);
      dayCellTexts.push(cellStr);

      const directPairs = parseDayCellToPairs(cell);
      const pairs =
        directPairs.length > 0 || !companionJobRow
          ? directPairs
          : parseSplitDayCellsToPairs(companionJobRow[c], cell);
      dayPairsByDay[d] = pairs;

      if (pairs.length > 0) sawAnyJob = true;

      for (const p of pairs) {
        const jobNo = normalizeJobNo(p.jobNo);
        const hrs = toNum(p.hours);
        if (!jobNo || hrs <= 0) continue;
        weekHoursByJobNo[jobNo] = toNum(weekHoursByJobNo[jobNo]) + hrs;
      }
    }

    const lastDayJobs = computeLastDayJobs(dayPairsByDay);
    const chosenJobs = chooseMaxHoursJobs(weekHoursByJobNo);

    const wholeWeekUnavailableByDays = isAllWeekXOrSkip(dayCellTexts);

    // OK: Key rule: TOTAL HOURS == 0 => unavailable if no jobs
    const totalIndicatesUnavailable =
      totalHours != null && totalHours === 0 && !sawAnyJob;

    // OK: Special: if TOTAL HOURS > 0 but we parsed no job numbers => keep unassigned (no fallback)
    const noValidJobsButHasHours =
      !sawAnyJob && (totalHours != null ? totalHours > 0 : false);

    // skipped=true when no jobs and any strong unavailability signal
    const skipped =
      !sawAnyJob &&
      (totalIndicatesUnavailable ||
        nameHasSkip ||
        pgHasSkip ||
        wholeWeekUnavailableByDays);

    out.push({
      name,
      pg,
      totalHours,
      skipped,
      noValidJobsButHasHours,
      lastDayJobs,
      weekHoursByJobNo,
      chosenJobs,
    });
  }

  return out;
}

export async function parseAssignmentExcelFile(
  file: File,
): Promise<ParsedEmployeeAssignment[]> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: "array" });

  const ws = pickBestSheet(workbook);

  const rows = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  }) as unknown[][];

  return parseAssignmentExcelRows(rows);
}
