import React, { useMemo, useRef, useState } from "react";

type ISODate = string; // "YYYY-MM-DD"

export type TimelineLike = {
  id: string;
  start_date: ISODate;
  end_date: ISODate;
};

type Props = {
  timeline: TimelineLike;

  /** Pixel offset from the left edge of the row content area */
  leftPx: number;

  /** Width in pixels (computed from start/end and your calendar scale) */
  widthPx: number;

  /** Width (px) for a single day column. Used for snapping date changes. */
  dayWidthPx: number;

  /** The visible grid start date (the date represented by x=0). */
  gridStartDate: Date;

  /** Called continuously while dragging (live preview) */
  onPreview?: (patch: Partial<TimelineLike>) => void;

  /** Called once on pointer up to persist. */
  onCommit: (patch: Partial<TimelineLike>) => Promise<void> | void;

  /** Optional: disable resizing in some modes */
  disabled?: boolean;

  /** Optional: minimum duration in days (inclusive range). Default: 0 (allow same day). */
  minDurationDays?: number;
};

type ResizeMode = "start" | "end" | null;

function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function toISODate(d: Date): ISODate {
  // Always output as local date YYYY-MM-DD (no time)
  const yyyy = d.getFullYear();
  const mm = pad2(d.getMonth() + 1);
  const dd = pad2(d.getDate());
  return `${yyyy}-${mm}-${dd}`;
}

function parseISODate(iso: ISODate): Date {
  // Create local date at midnight
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

function addDays(d: Date, days: number): Date {
  const nd = new Date(d);
  nd.setDate(nd.getDate() + days);
  return nd;
}

function diffDays(a: Date, b: Date): number {
  // b - a in days (rounded to nearest whole day)
  const msPerDay = 24 * 60 * 60 * 1000;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / msPerDay);
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export default function ResizableTimelineBar({
  timeline,
  leftPx,
  widthPx,
  dayWidthPx,
  gridStartDate,
  onPreview,
  onCommit,
  disabled = false,
  minDurationDays = 0,
}: Props) {
  const barRef = useRef<HTMLDivElement | null>(null);

  const [resizeMode, setResizeMode] = useState<ResizeMode>(null);
  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    text: string;
  }>({ visible: false, x: 0, y: 0, text: "" });

  // Keep original dates for drag baseline
  const dragBase = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    initialStart: Date;
    initialEnd: Date;
  } | null>(null);

  const startDate = useMemo(
    () => parseISODate(timeline.start_date),
    [timeline.start_date],
  );
  const endDate = useMemo(
    () => parseISODate(timeline.end_date),
    [timeline.end_date],
  );

  function updateTooltip(clientX: number, clientY: number, text: string) {
    setTooltip({
      visible: true,
      x: clientX + 12,
      y: clientY + 12,
      text,
    });
  }

  function hideTooltip() {
    setTooltip((t) => ({ ...t, visible: false }));
  }

  function pointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    mode: "start" | "end",
  ) {
    if (disabled) return;

    // Important: prevent your timeline drag/selection behavior from firing
    e.preventDefault();
    e.stopPropagation();

    const el = barRef.current;
    if (!el) return;

    // Capture pointer so we keep getting move/up events without global listeners
    el.setPointerCapture(e.pointerId);

    dragBase.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      initialStart: startDate,
      initialEnd: endDate,
    };

    setResizeMode(mode);
    updateTooltip(
      e.clientX,
      e.clientY,
      mode === "start"
        ? `Start: ${timeline.start_date}`
        : `End: ${timeline.end_date}`,
    );
  }

  async function pointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!resizeMode) return;

    e.preventDefault();
    e.stopPropagation();

    const base = dragBase.current;
    dragBase.current = null;

    setResizeMode(null);
    hideTooltip();

    // The timeline props might already be updated by parent preview.
    // So commit using current timeline values is safest.
    // However, if you prefer commit based on last preview state, keep it in parent.
    // Here we do nothing else; parent is expected to have applied previewed patch.
    // But we will still call onCommit with "no-op" if needed?
    // Better: commit should be called by parent at the moment it applies final patch.
    // We'll commit only if we computed a patch in the last move.
    if (!base) return;
  }

  function pointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!resizeMode) return;

    e.preventDefault();
    e.stopPropagation();

    const base = dragBase.current;
    if (!base) return;

    const dx = e.clientX - base.startX;

    // Convert dx pixels into days (snap)
    const deltaDays = Math.round(dx / dayWidthPx);

    const initialStart = base.initialStart;
    const initialEnd = base.initialEnd;

    let nextStart = initialStart;
    let nextEnd = initialEnd;

    if (resizeMode === "start") {
      nextStart = addDays(initialStart, deltaDays);

      // Enforce min duration: end - start >= minDurationDays
      const maxStart = addDays(initialEnd, -minDurationDays);
      if (nextStart > maxStart) nextStart = maxStart;
    } else {
      nextEnd = addDays(initialEnd, deltaDays);

      // Enforce min duration: end - start >= minDurationDays
      const minEnd = addDays(initialStart, minDurationDays);
      if (nextEnd < minEnd) nextEnd = minEnd;
    }

    // Optional: clamp to not go before gridStartDate too far if you want,
    // but leaving it unconstrained is often better.

    const patch: Partial<TimelineLike> =
      resizeMode === "start"
        ? { start_date: toISODate(nextStart) }
        : { end_date: toISODate(nextEnd) };

    // Live tooltip
    updateTooltip(
      e.clientX,
      e.clientY,
      resizeMode === "start"
        ? `Start: ${patch.start_date}`
        : `End: ${patch.end_date}`,
    );

    onPreview?.(patch);
  }

  // When pointer capture is lost (e.g., OS interrupts), ensure cleanup
  async function pointerCancel(e: React.PointerEvent<HTMLDivElement>) {
    if (!resizeMode) return;
    e.preventDefault();
    e.stopPropagation();
    dragBase.current = null;
    setResizeMode(null);
    hideTooltip();
  }

  // Commit behavior:
  // We recommend parent commit on pointerUp of the bar after it has a final patch.
  // So we expose a "commit" helper via double-calling:
  // - onPreview updates local view
  // - onCommit is called on handle release by parent (see integration file)
  //
  // But we still need a reliable "release" signal for parent.
  // We'll emit a custom DOM event-free callback: parent can provide onCommit and we call it on pointer up
  // with the final patch computed from base + dx. That's simplest.
  async function handlePointerUpCommit(e: React.PointerEvent<HTMLDivElement>) {
    if (!resizeMode) return;

    e.preventDefault();
    e.stopPropagation();

    const base = dragBase.current;
    dragBase.current = null;

    const dx = e.clientX - (base?.startX ?? e.clientX);
    const deltaDays = Math.round(dx / dayWidthPx);

    let finalStart = base?.initialStart ?? startDate;
    let finalEnd = base?.initialEnd ?? endDate;

    if (resizeMode === "start") {
      finalStart = addDays(finalStart, deltaDays);
      const maxStart = addDays(finalEnd, -minDurationDays);
      if (finalStart > maxStart) finalStart = maxStart;

      await onCommit({ start_date: toISODate(finalStart) });
    } else {
      finalEnd = addDays(finalEnd, deltaDays);
      const minEnd = addDays(finalStart, minDurationDays);
      if (finalEnd < minEnd) finalEnd = minEnd;

      await onCommit({ end_date: toISODate(finalEnd) });
    }

    setResizeMode(null);
    hideTooltip();
  }

  // Visual handles
  const handleCommon =
    "absolute top-0 h-full w-[10px] cursor-ew-resize select-none touch-none";
  const leftHandle = `${handleCommon} left-0`;
  const rightHandle = `${handleCommon} right-0`;

  return (
    <>
      <div
        ref={barRef}
        className="absolute top-[6px] h-[26px] rounded-md bg-slate-600/80 hover:bg-slate-600 text-white"
        style={{
          left: `${leftPx}px`,
          width: `${Math.max(8, widthPx)}px`,
        }}
        // These keep the component "side-effect free" (no window listeners)
        onPointerMove={pointerMove}
        onPointerUp={handlePointerUpCommit}
        onPointerCancel={pointerCancel}
      >
        {/* Left resize handle */}
        <div
          className={leftHandle}
          onPointerDown={(e) => pointerDown(e, "start")}
          title="Drag to change start date"
        >
          {/* Tiny visual grip */}
          <div className="absolute left-[3px] top-[6px] bottom-[6px] w-[2px] rounded bg-white/50" />
        </div>

        {/* Right resize handle */}
        <div
          className={rightHandle}
          onPointerDown={(e) => pointerDown(e, "end")}
          title="Drag to change end date"
        >
          <div className="absolute right-[3px] top-[6px] bottom-[6px] w-[2px] rounded bg-white/50" />
        </div>

        {/* Optional label in center */}
        <div className="px-3 h-full flex items-center text-xs truncate">
          {timeline.start_date} {"->"} {timeline.end_date}
        </div>
      </div>

      {/* Tooltip */}
      {tooltip.visible && (
        <div
          className="fixed z-[9999] pointer-events-none rounded-md bg-black/85 text-white text-xs px-2 py-1 shadow"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.text}
        </div>
      )}
    </>
  );
}
