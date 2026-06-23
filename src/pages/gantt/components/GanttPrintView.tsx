// GanttPrintView.tsx
import React, { useMemo } from "react";
import type { Foreman, GanttProject, Timeline } from "./types";
import { projectStateColor, projectStateLabel } from "./types";

type Props = {
  title: string;

  foremen: Foreman[];
  projectsById: Record<string, GanttProject>;
  projectsList: GanttProject[];

  timelines: Timeline[];

  rangeStart: Date;
  rangeEnd: Date;
};

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

function parseISO(iso: string) {
  // local noon to avoid DST drift
  const [y, m, d] = iso.split("-").map((x) => parseInt(x, 10));
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function startOfMonthLocal(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12, 0, 0, 0);
}

function addMonthsSafe(date: Date, deltaMonths: number) {
  const d = new Date(date.getFullYear(), date.getMonth(), 1, 12, 0, 0, 0);
  d.setMonth(d.getMonth() + deltaMonths);
  return d;
}

function monthsBetweenInclusive(a: Date, b: Date) {
  const a0 = startOfMonthLocal(a);
  const b0 = startOfMonthLocal(b);
  return (
    (b0.getFullYear() - a0.getFullYear()) * 12 +
    (b0.getMonth() - a0.getMonth()) +
    1
  );
}

function daysInMonthLocal(y: number, m0: number) {
  // m0 is 0-based
  return new Date(y, m0 + 1, 0, 12, 0, 0, 0).getDate();
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * OK: Special projects (must match your grid)
 */
const SPECIAL_PAVING_PROJECT_ID = "00000000-0000-0000-0000-000000000999";
const SPECIAL_POTHOLING_PROJECT_ID = "00000000-0000-0000-0000-000000000998";
const SPECIAL_PAVING_MARKER = "__special_paving_schedule__";
const SPECIAL_PAVING_MARKER_DB = "__SPECIAL_PAVING_SCHEDULE__";
const SPECIAL_POTHOLING_MARKER = "__special_potholing__";
const SPECIAL_POTHOLING_MARKER_DB = "__SPECIAL_POTHOLING__";

type SpecialKind = "paving" | "potholing" | null;

function normalize(s: any) {
  return String(s ?? "")
    .trim()
    .toLowerCase();
}

function specialKindForProject(p?: GanttProject | null): SpecialKind {
  if (!p) return null;

  const pid = String((p as any).id ?? "");
  if (pid === SPECIAL_PAVING_PROJECT_ID) return "paving";
  if (pid === SPECIAL_POTHOLING_PROJECT_ID) return "potholing";

  const desc = normalize((p as any).description ?? "");
  if (
    desc === normalize(SPECIAL_PAVING_MARKER) ||
    desc === normalize(SPECIAL_PAVING_MARKER_DB)
  )
    return "paving";
  if (
    desc === normalize(SPECIAL_POTHOLING_MARKER) ||
    desc === normalize(SPECIAL_POTHOLING_MARKER_DB)
  )
    return "potholing";

  const nm = normalize((p as any).name ?? "");
  if (nm.includes("paving schedule") || nm === "paving") return "paving";
  if (nm.includes("potholing") || nm.includes("pot holing")) return "potholing";

  return null;
}

function specialTheme(kind: Exclude<SpecialKind, null>) {
  if (kind === "paving") {
    return {
      bg: "#0f766e",
      fg: "#ffffff",
      border: "rgba(13, 148, 136, 0.90)",
      stripeA: "rgba(255,255,255,0.22)",
      stripeB: "rgba(255,255,255,0.06)",
      icon: "Paving",
      label: "Paving Schedule",
    };
  }
  return {
    bg: "#7c2d12",
    fg: "#ffffff",
    border: "rgba(234, 88, 12, 0.90)",
    stripeA: "rgba(255,255,255,0.20)",
    stripeB: "rgba(255,255,255,0.06)",
    icon: "Potholing",
    label: "Potholing",
  };
}

function buildSpecialBackground(stripeA: string, stripeB: string) {
  return `repeating-linear-gradient(45deg, ${stripeA} 0px, ${stripeA} 10px, ${stripeB} 10px, ${stripeB} 20px)`;
}

/**
 * OK: Match WEBSITE blue:
 * Use projectStateColor() like the live grid. If it resolves to a gray fallback,
 * use a stable site-like blue.
 */
const FALLBACK_SITE_BLUE = "#4aa8e6";
const GRAY_FALLBACKS = new Set(
  ["#94a3b8", "#9ca3af", "#a1a1aa", "#cbd5e1", "#64748b", "#6b7280"].map((x) =>
    x.toLowerCase(),
  ),
);

function normalizeHex(c: any) {
  return String(c ?? "")
    .trim()
    .toLowerCase();
}

function normalBarBgForProject(p?: GanttProject | null): string {
  if (!p) return FALLBACK_SITE_BLUE;

  const raw = projectStateColor((p as any).state);
  const col = normalizeHex(raw);

  if (!col) return FALLBACK_SITE_BLUE;
  if (GRAY_FALLBACKS.has(col)) return FALLBACK_SITE_BLUE;

  return raw;
}

// OK: Website uses BLACK text on normal bars/pills
const NORMAL_TEXT = "#0f172a";

/**
 * OK: html2canvas-safe text (avoid "half-cut")
 */
const TEXT_FIX: React.CSSProperties = {
  lineHeight: 3,
  boxSizing: "border-box",
};

const LIFT_UP = "translateY(-8px)";

/**
 * OK: Lane layout FIX:
 * Website is day-precise; old PDF layout was month-precise.
 * This version computes start/end X at DAY precision inside each month,
 * and uses end_date as EXCLUSIVE (matches website).
 */
type LaidOut = {
  t: Timeline;
  lane: number;
  startX: number; // absolute X (includes leftColW)
  endX: number; // absolute X (includes leftColW), EXCLUSIVE
};

type MonthMeta = {
  mStart: Date; // start of month local noon
  days: number;
  xStart: number; // absolute X where this month begins
};

function buildMonthMeta(
  rangeStart: Date,
  monthsLen: number,
  leftColW: number,
  monthWidth: number,
) {
  const start = startOfMonthLocal(rangeStart);
  const months: MonthMeta[] = [];
  for (let i = 0; i < monthsLen; i++) {
    const mStart = startOfMonthLocal(addMonthsSafe(start, i));
    const days = daysInMonthLocal(mStart.getFullYear(), mStart.getMonth());
    months.push({
      mStart,
      days,
      xStart: leftColW + i * monthWidth,
    });
  }
  return months;
}

function timelineOverlapsRange(t: Timeline, rangeStart: Date, rangeEnd: Date) {
  const rangeStartMonth = startOfMonthLocal(rangeStart);
  const rangeEndExclusive = addMonthsSafe(startOfMonthLocal(rangeEnd), 1);

  const s = parseISO(t.start_date);
  const eExclusive = addDays(parseISO(t.end_date), 1);

  // no overlap
  if (eExclusive.getTime() <= rangeStartMonth.getTime()) return false;
  if (s.getTime() >= rangeEndExclusive.getTime()) return false;

  return true;
}

function clampDate(d: Date, lo: Date, hi: Date) {
  const t = d.getTime();
  return new Date(clamp(t, lo.getTime(), hi.getTime()));
}

function xForDate(
  d: Date,
  rangeStartMonth: Date,
  rangeEndExclusive: Date,
  monthMeta: MonthMeta[],
  leftColW: number,
  monthWidth: number,
) {
  // clamp to renderable range
  const dd = clampDate(d, rangeStartMonth, rangeEndExclusive);

  // If equals endExclusive, return far right boundary
  if (dd.getTime() >= rangeEndExclusive.getTime()) {
    return leftColW + monthMeta.length * monthWidth;
  }

  const start = rangeStartMonth;
  const monthIndex =
    (dd.getFullYear() - start.getFullYear()) * 12 +
    (dd.getMonth() - start.getMonth());

  const mi = clamp(monthIndex, 0, monthMeta.length - 1);
  const meta = monthMeta[mi];

  const day = dd.getDate(); // 1..days
  const day0 = clamp(day - 1, 0, meta.days); // 0-based
  const dayW = monthWidth / meta.days;

  return meta.xStart + day0 * dayW;
}

function addDays(date: Date, days: number) {
  // keep local noon to avoid DST drift (consistent with parseISO)
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    12,
    0,
    0,
    0,
  );
}

function layoutIntoLanesDayPrecise(
  items: Timeline[],
  rangeStart: Date,
  rangeEnd: Date,
  monthMeta: MonthMeta[],
  leftColW: number,
  monthWidth: number,
) {
  const rangeStartMonth = startOfMonthLocal(rangeStart);

  // end month is inclusive; use exclusive boundary at the start of next month
  const rangeEndExclusive = addMonthsSafe(startOfMonthLocal(rangeEnd), 1);

  const laid: Omit<LaidOut, "lane">[] = (items ?? [])
    .map((t) => {
      const sRaw = parseISO(t.start_date);

      // OK: Web grid treats end_date as inclusive (ends at end of that day)
      // Convert to exclusive boundary for layout math
      const eRaw = addDays(parseISO(t.end_date), 1);

      // OK: CRITICAL FIX:
      // If timeline is completely outside the visible range, DO NOT clamp it into range.
      // This is what was causing Jan-ending jobs to appear in Feb.
      if (
        eRaw.getTime() <= rangeStartMonth.getTime() || // ends before/at range start => no overlap
        sRaw.getTime() >= rangeEndExclusive.getTime() // starts at/after range end => no overlap
      ) {
        return null;
      }

      // OK: Only clamp AFTER we know it overlaps (for partially visible bars)
      const s = clampDate(sRaw, rangeStartMonth, rangeEndExclusive);
      const e = clampDate(eRaw, rangeStartMonth, rangeEndExclusive);

      const startX = xForDate(
        s,
        rangeStartMonth,
        rangeEndExclusive,
        monthMeta,
        leftColW,
        monthWidth,
      );

      let endX = xForDate(
        e,
        rangeStartMonth,
        rangeEndExclusive,
        monthMeta,
        leftColW,
        monthWidth,
      );

      // ensure visible width (avoid zero-width)
      if (endX <= startX) endX = startX + Math.max(6, monthWidth / 30);

      return { t, startX, endX };
    })
    .filter(Boolean) as Omit<LaidOut, "lane">[];

  laid.sort((a, b) => {
    if (a.startX !== b.startX) return a.startX - b.startX;
    return a.endX - b.endX;
  });

  const lanesLastEndX: number[] = [];
  const out: LaidOut[] = [];

  for (const it of laid) {
    const sX = it.startX;
    const eX = it.endX;

    let lane = -1;
    for (let i = 0; i < lanesLastEndX.length; i++) {
      // non-overlap check using EXCLUSIVE end (allow equality)
      if (sX >= lanesLastEndX[i] - 0.01) {
        lane = i;
        break;
      }
    }

    if (lane === -1) {
      lane = lanesLastEndX.length;
      lanesLastEndX.push(eX);
    } else {
      lanesLastEndX[lane] = eX;
    }

    out.push({ t: it.t, lane, startX: sX, endX: eX });
  }

  return { out, lanesCount: Math.max(1, lanesLastEndX.length) };
}

export function GanttPrintView({
  title,
  foremen,
  projectsById,
  projectsList,
  timelines,
  rangeStart,
  rangeEnd,
}: Props) {
  const { months, monthWidth, leftColW, headerH, barH, laneGap, rowPadY } =
    useMemo(() => {
      const leftColW = 240;
      const monthWidth = 74;
      const headerH = 44;

      const barH = 14;
      const laneGap = 6;
      const rowPadY = 6;

      const count = monthsBetweenInclusive(rangeStart, rangeEnd);
      const months = Array.from({ length: count }, (_, i) =>
        startOfMonthLocal(addMonthsSafe(rangeStart, i)),
      );

      return { months, monthWidth, leftColW, headerH, barH, laneGap, rowPadY };
    }, [rangeStart, rangeEnd]);

  const monthMeta = useMemo(() => {
    return buildMonthMeta(rangeStart, months.length, leftColW, monthWidth);
  }, [rangeStart, months.length, leftColW, monthWidth]);

  const rangeLabel = useMemo(() => {
    const s = startOfMonthLocal(rangeStart);
    const e = startOfMonthLocal(rangeEnd);
    return `${MONTHS[s.getMonth()]} ${s.getFullYear()} -> ${MONTHS[e.getMonth()]} ${e.getFullYear()}`;
  }, [rangeStart, rangeEnd]);

  const totalGridW = leftColW + months.length * monthWidth;

  /// OK: FIXED: today red line at DAY precision (matches website)
  const todayX = useMemo(() => {
    const now = new Date();
    const todayNoon = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
      0,
      0,
      0,
    );

    const rangeStartMonth = startOfMonthLocal(rangeStart);
    const rangeEndExclusive = addMonthsSafe(startOfMonthLocal(rangeEnd), 1);

    return xForDate(
      todayNoon,
      rangeStartMonth,
      rangeEndExclusive,
      monthMeta,
      leftColW,
      monthWidth,
    );
  }, [rangeStart, rangeEnd, monthMeta, leftColW, monthWidth]);

  const timelinesByForeman = useMemo(() => {
    const map: Record<string, Timeline[]> = {};
    for (const t of timelines) (map[t.foreman_id] ??= []).push(t);
    return map;
  }, [timelines]);

  const sortedForemen = useMemo(() => {
    return [...(foremen ?? [])].sort((a, b) =>
      String(a.full_name ?? "").localeCompare(String(b.full_name ?? "")),
    );
  }, [foremen]);

  const sortedProjects = useMemo(() => {
    // OK: EXACTLY match the list caller provides (web should pass paletteProjects)
    const uniq = new Map<string, GanttProject>();

    for (const p of projectsList ?? []) {
      const id = String((p as any).id ?? "");
      if (!id) continue;
      uniq.set(id, p);
    }

    const out = Array.from(uniq.values());
    out.sort((a, b) =>
      String(a.name ?? "").localeCompare(String(b.name ?? "")),
    );
    return out;
  }, [projectsList]);

  return (
    <div
      style={{
        width: totalGridW,
        background: "#fff",
        color: "#0f172a",
        fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial",
      }}
    >
      {/* HEADER */}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          padding: "10px 12px 8px 12px",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 800 }}>{title}</div>
        <div style={{ fontSize: 12, color: "#475569", fontWeight: 700 }}>
          Range: {rangeLabel}
        </div>
      </div>

      {/* GRID HEADER */}
      <div
        style={{
          display: "flex",
          height: headerH,
          borderBottom: "1px solid #e2e8f0",
          background: "#f8fafc",
        }}
      >
        <div
          style={{
            width: leftColW,
            padding: "8px 10px",
            fontSize: 12,
            fontWeight: 800,
            borderRight: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            ...TEXT_FIX,
          }}
        >
          Foreman
        </div>

        <div style={{ display: "flex", flex: 1 }}>
          {months.map((m) => (
            <div
              key={`${m.getFullYear()}-${m.getMonth()}`}
              style={{
                width: monthWidth,
                borderRight: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 800,
                color: "#334155",
                ...TEXT_FIX,
              }}
            >
              {MONTHS[m.getMonth()]} {m.getFullYear()}
            </div>
          ))}
        </div>
      </div>

      {/* BODY */}
      <div style={{ position: "relative" }}>
        <div
          style={{
            position: "absolute",
            left: todayX,
            top: 0,
            bottom: 0,
            width: 0,
            borderLeft: "2px solid #ef4444",
            zIndex: 50,
            pointerEvents: "none",
          }}
        />

        {sortedForemen.map((f) => {
          const rowTimelines = timelinesByForeman[f.id] ?? [];

          // OK: FIX: day-precise lane layout (prevents false overlaps within same month)
          const { out: laidOut, lanesCount } = layoutIntoLanesDayPrecise(
            rowTimelines,
            rangeStart,
            rangeEnd,
            monthMeta,
            leftColW,
            monthWidth,
          );

          const laneH = barH + laneGap;
          const rowH = Math.max(1, lanesCount) * laneH - laneGap + rowPadY * 2;

          return (
            <div
              key={f.id}
              style={{
                display: "flex",
                height: rowH,
                borderBottom: "1px solid #edf2f7",
              }}
            >
              <div
                style={{
                  width: leftColW,
                  borderRight: "1px solid #e2e8f0",
                  padding: "0 10px",
                  display: "flex",
                  alignItems: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#0f172a",
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                  ...TEXT_FIX,
                }}
                title={String(f.full_name ?? "")}
              >
                {String(f.full_name ?? "")}
              </div>

              <div
                style={{
                  position: "relative",
                  width: months.length * monthWidth,
                  height: rowH,
                }}
              >
                {/* month grid vertical lines */}
                {months.map((_, i) => (
                  <div
                    key={`grid-${f.id}-${i}`}
                    style={{
                      position: "absolute",
                      left: i * monthWidth,
                      top: 0,
                      bottom: 0,
                      width: 0,
                      borderLeft: "1px solid #e2e8f0",
                      pointerEvents: "none",
                    }}
                  />
                ))}

                {laidOut.map(({ t, lane, startX, endX }) => {
                  const proj = projectsById[t.project_id];
                  const kind = specialKindForProject(proj);
                  const isSpecial = kind != null;

                  const label = (() => {
                    if (isSpecial) {
                      const th = specialTheme(kind!);
                      return `${th.icon} ${proj?.name ?? th.label}`;
                    }
                    return proj?.name ?? "Project";
                  })();

                  // convert absolute X -> row-inner X (0..)
                  const left = startX - leftColW;
                  const width = endX - startX;

                  const isRecordedDraft = !!(t as any).isRecordedDraft;

                  const bg = isRecordedDraft
                    ? "#f59e0b"
                    : isSpecial
                      ? specialTheme(kind!).bg
                      : normalBarBgForProject(proj);

                  const fg = isRecordedDraft
                    ? "#000000"
                    : isSpecial
                      ? specialTheme(kind!).fg
                      : NORMAL_TEXT;

                  const border = isRecordedDraft
                    ? "1px solid #d97706"
                    : isSpecial
                      ? `1px solid ${specialTheme(kind!).border}`
                      : "1px solid rgba(15,23,42,0.22)";

                  const bgImg = isRecordedDraft
                    ? undefined
                    : isSpecial
                      ? buildSpecialBackground(
                          specialTheme(kind!).stripeA,
                          specialTheme(kind!).stripeB,
                        )
                      : undefined;

                  const top = rowPadY + lane * laneH;

                  return (
                    <div
                      key={t.id}
                      title={`${label}\n${t.start_date} -> ${t.end_date}`}
                      style={{
                        position: "absolute",
                        left,
                        top,
                        height: barH,
                        width: Math.max(24, width - 6),
                        borderRadius: 0,
                        background: bg,
                        backgroundImage: bgImg,
                        backgroundBlendMode: isSpecial ? "overlay" : undefined,
                        border,
                        boxSizing: "border-box",

                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        paddingLeft: 0,
                        paddingRight: 0,
                        overflow: "hidden",

                        color: fg,
                        fontSize: 10.5,
                        fontWeight: 900,
                        ...TEXT_FIX,
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          width: "100%",
                          maxWidth: "100%",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          textAlign: "center",
                          transform: LIFT_UP,
                          pointerEvents: "none",
                        }}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* OK: PROJECTS (TEXT ONLY + INLINE BULLETS) */}
      <div style={{ padding: "4px 8px 6px 8px" }}>
        <div
          style={{
            fontSize: 11,
            fontWeight: 900,
            color: "#0f172a",
            marginBottom: 3,
          }}
        >
          Projects
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            columnGap: 12,
            rowGap: 4,
            fontSize: 10,
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          {sortedProjects.map((p) => {
            const kind = specialKindForProject(p);
            const isSpecial = kind != null;

            const stateLabel = projectStateLabel((p as any).state);

            const text = isSpecial
              ? `${specialTheme(kind!).icon} ${p.name}`
              : p.name;

            return (
              <div
                key={p.id}
                title={
                  isSpecial
                    ? `${text} (Special)`
                    : `${text} ${stateLabel || ""}`.trim()
                }
                style={{
                  display: "inline-flex",
                  alignItems: "baseline",
                  gap: 6,

                  // Lock: Keep original wrapping behavior
                  whiteSpace: "normal",
                  wordBreak: "break-word",
                  overflowWrap: "anywhere",
                }}
              >
                {/* OK: Bullet added here */}
                <span style={{ marginRight: 4 }}>-</span>

                <span>
                  {text}
                  {!isSpecial && stateLabel ? (
                    <span style={{ color: "#64748b", fontWeight: 700 }}>
                      {" "}
                      {stateLabel}
                    </span>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
