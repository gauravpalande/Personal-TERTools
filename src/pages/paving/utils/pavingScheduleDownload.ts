// pages/paving/utils/pavingScheduleDownload.ts
import { jsPDF } from "jspdf";
import type { PavingJob } from "../types";
import { addDays, toISODate } from "./pavingDates";

type DownloadArgs = {
  /**
   * NEW (Option A):
   * Allows VacSchedule to reuse this PDF generator without TS errors.
   * Does not change behavior unless you choose to use it (title/labels).
   */
  mode?: "paving" | "vac";

  // Existing monthly API (kept for backward compatibility)
  month?: number; // 1-12
  year?: number;

  // New range API (used for "next 3 weeks")
  startISO?: string; // inclusive
  endISO?: string; // inclusive
  weeks?: number; // e.g. 3 (if provided, end is derived)

  jobs: PavingJob[];
  getJobDisplayName: (job: PavingJob) => string;

  // optional label override
  titleOverride?: string;
};

function parseISODate(iso: string): Date {
  // iso expected YYYY-MM-DD
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function formatMonthTitle(month: number, year: number) {
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function formatRangeLabel(startISO: string, endISO: string) {
  const s = parseISODate(startISO);
  const e = parseISODate(endISO);
  const sTxt = s.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const eTxt = e.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${sTxt} - ${eTxt}`;
}

// Monday start (Mon-Fri calendar like your month PDF)
function startOfWeekMonday(d: Date): Date {
  const day = d.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day; // shift back to Monday
  const out = new Date(d);
  out.setDate(out.getDate() + diff);
  out.setHours(0, 0, 0, 0);
  return out;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const h = hex.replace("#", "").trim();
  if (h.length !== 6) return null;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if ([r, g, b].some((x) => Number.isNaN(x))) return null;
  return { r, g, b };
}

function luminance(rgb: { r: number; g: number; b: number }) {
  // perceived luminance
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
}

function pickTextColorForBg(bgHex: string) {
  const rgb = hexToRgb(bgHex);
  if (!rgb) return { r: 255, g: 255, b: 255 };
  return luminance(rgb) > 160
    ? { r: 0, g: 0, b: 0 }
    : { r: 255, g: 255, b: 255 };
}

function clampLines(lines: string[], maxLines: number) {
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  // add ellipsis to last line
  cut[maxLines - 1] = cut[maxLines - 1].replace(/\s+$/, "") + "...";
  return cut;
}

function safeText(s: string | null | undefined) {
  return (s ?? "").trim();
}

export async function downloadPavingSchedulePdf(args: DownloadArgs) {
  const { jobs, getJobDisplayName } = args;

  const productMode: "paving" | "vac" = args.mode ?? "paving";

  // ---------------------------
  // Determine date window
  // ---------------------------
  let mode: "month" | "range" = "month";

  let rangeStartISO: string | null = null;
  let rangeEndISO: string | null = null;

  if (args.startISO) {
    mode = "range";
    rangeStartISO = args.startISO;

    if (args.endISO) {
      rangeEndISO = args.endISO;
    } else if (typeof args.weeks === "number" && args.weeks > 0) {
      const start = parseISODate(args.startISO);
      const end = addDays(start, args.weeks * 7 - 1); // inclusive end day
      rangeEndISO = toISODate(end);
    } else {
      // default: 3 weeks if not specified
      const start = parseISODate(args.startISO);
      const end = addDays(start, 21 - 1);
      rangeEndISO = toISODate(end);
    }
  } else {
    // month mode
    const month = args.month;
    const year = args.year;
    if (!month || !year) {
      throw new Error("Missing month/year for monthly schedule download.");
    }

    const first = new Date(year, month - 1, 1);
    const last = new Date(year, month, 0);

    rangeStartISO = toISODate(first);
    rangeEndISO = toISODate(last);
  }

  if (!rangeStartISO || !rangeEndISO) throw new Error("Invalid date range.");

  const rangeStart = parseISODate(rangeStartISO);
  const rangeEnd = parseISODate(rangeEndISO);

  // Our PDF calendar is Mon-Fri, so we render full weeks around the range:
  const gridStartMonday = startOfWeekMonday(rangeStart);

  // compute weeks to render
  let weeksToRender = 0;
  if (mode === "range") {
    if (typeof args.weeks === "number" && args.weeks > 0) weeksToRender = args.weeks;
    else weeksToRender = 3;
  } else {
    // Month view: render enough rows to cover the month and trailing week.
    const lastDay = rangeEnd;
    const endWeekMonday = startOfWeekMonday(lastDay);
    const diffDays = Math.round(
      (endWeekMonday.getTime() - gridStartMonday.getTime()) / (1000 * 60 * 60 * 24)
    );
    weeksToRender = Math.floor(diffDays / 7) + 2; // include week containing last day + trailing week
    weeksToRender = Math.max(5, Math.min(6, weeksToRender));
  }

  // ---------------------------
  // Prepare jobs map (by YYYY-MM-DD)
  // ---------------------------
  const byDate: Record<string, PavingJob[]> = {};
  for (const j of jobs) {
    if (!j.scheduled_date) continue;
    if (j.is_done) continue;

    if (mode === "range") {
      if (j.scheduled_date < rangeStartISO || j.scheduled_date > rangeEndISO) continue;
    } else {
      if (j.scheduled_date < rangeStartISO || j.scheduled_date > rangeEndISO) continue;
    }

    if (!byDate[j.scheduled_date]) byDate[j.scheduled_date] = [];
    byDate[j.scheduled_date].push(j);
  }

  for (const k of Object.keys(byDate)) {
    byDate[k].sort((a, b) => getJobDisplayName(a).localeCompare(getJobDisplayName(b)));
  }

  // ---------------------------
  // Create PDF (A4 landscape)
  // ---------------------------
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const marginX = 40;
  const titleY = 48;

  const gridTop = 105;
  const gridBottom = pageH - 55;
  const gridH = gridBottom - gridTop;

  const cols = 5; // Mon-Fri
  const cellW = (pageW - marginX * 2) / cols;
  const rows = weeksToRender;
  const cellH = gridH / rows;

  const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  // Title
  const baseTitlePrefix = productMode === "vac" ? "Vacuum" : "Paving";

  const title =
    args.titleOverride ??
    (mode === "month"
      ? `${baseTitlePrefix} Schedule - ${formatMonthTitle(args.month!, args.year!)}`
      : `${baseTitlePrefix} Schedule - Next ${weeksToRender} Weeks`);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text(title, pageW / 2, titleY, { align: "center" });

  // Range label under title for range mode
  if (mode === "range") {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(80);
    doc.text(formatRangeLabel(rangeStartISO, rangeEndISO), pageW / 2, titleY + 22, {
      align: "center",
    });
    doc.setTextColor(0);
  }

  // Weekday header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  for (let c = 0; c < cols; c++) {
    const x = marginX + c * cellW + cellW / 2;
    doc.text(weekdayNames[c], x, gridTop - 12, { align: "center" });
  }

  // Grid lines
  doc.setDrawColor(180);
  doc.setLineWidth(1);

  // Outer border
  doc.rect(marginX, gridTop, pageW - marginX * 2, gridH);

  // Vertical lines
  for (let c = 1; c < cols; c++) {
    const x = marginX + c * cellW;
    doc.line(x, gridTop, x, gridTop + gridH);
  }

  // Horizontal lines
  for (let r = 1; r < rows; r++) {
    const y = gridTop + r * cellH;
    doc.line(marginX, y, pageW - marginX, y);
  }

  // ---------------------------
  // Render each cell (dates + job blocks)
  // ---------------------------
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cellX = marginX + c * cellW;
      const cellY = gridTop + r * cellH;

      const d = addDays(gridStartMonday, r * 7 + c);
      const iso = toISODate(d);

      const inWindow = iso >= rangeStartISO && iso <= rangeEndISO;

      // Day number (top-right)
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);

      if (mode === "month" && !inWindow) {
        doc.setTextColor(150);
      } else {
        doc.setTextColor(0);
      }

      doc.text(String(d.getDate()), cellX + cellW - 10, cellY + 16, { align: "right" });
      doc.setTextColor(0);

      const dayJobs = byDate[iso] ?? [];

      // Month mode: don't render blocks on overflow days
      if (mode === "month" && !inWindow) continue;
      if (dayJobs.length === 0) continue;

      const innerPadX = 6;
      const innerPadTop = 22;
      const blockGap = 6;

      const maxBlocksToShow = 2;
      const blocks = dayJobs.slice(0, maxBlocksToShow);

      const availableH = cellH - innerPadTop - 10;
      const blockH = Math.min(
        60,
        Math.max(44, (availableH - blockGap * (blocks.length - 1)) / blocks.length)
      );

      let blockY = cellY + innerPadTop;

      for (const job of blocks) {
        const bg = (job.job_color_hex ?? "#0a2a5e").toString();
        const rgb = hexToRgb(bg) ?? { r: 10, g: 42, b: 94 };
        const txt = pickTextColorForBg(bg);

        doc.setFillColor(rgb.r, rgb.g, rgb.b);
        doc.setDrawColor(rgb.r, rgb.g, rgb.b);
        doc.rect(cellX + innerPadX, blockY, cellW - innerPadX * 2, blockH, "F");

        doc.setTextColor(txt.r, txt.g, txt.b);

        const textX = cellX + innerPadX + 6;
        let textY = blockY + 16;

        const maxTextW = cellW - innerPadX * 2 - 12;

        // Title
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);

        const titleLines = clampLines(
          doc.splitTextToSize(getJobDisplayName(job), maxTextW) as string[],
          1
        );
        doc.text(titleLines, textX, textY);
        textY += 14;

        // Foreman (if present)
        const foreman = safeText(job.foreman);
        if (foreman) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          const foreLines = clampLines(
            doc.splitTextToSize(`Foreman: ${foreman}`, maxTextW) as string[],
            1
          );
          doc.text(foreLines, textX, textY);
          textY += 12;
        }

        // Notes (if present)
        const notes = safeText(job.project_notes);
        if (notes) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          const noteLines = clampLines(
            doc.splitTextToSize(`Notes: ${notes}`, maxTextW) as string[],
            2
          );
          doc.text(noteLines, textX, textY);
        }

        doc.setTextColor(0);
        blockY += blockH + blockGap;
      }

      // +N more indicator
      const remaining = dayJobs.length - blocks.length;
      if (remaining > 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(120);
        doc.text(`+${remaining} more`, cellX + 10, cellY + cellH - 10);
        doc.setTextColor(0);
      }
    }
  }

  // ---------------------------
  // Save
  // ---------------------------
  const fileName =
    mode === "month"
      ? `${productMode}-schedule-${String(args.year)}-${String(args.month).padStart(2, "0")}.pdf`
      : `${productMode}-schedule-next-${weeksToRender}-weeks.pdf`;

  doc.save(fileName);
}
