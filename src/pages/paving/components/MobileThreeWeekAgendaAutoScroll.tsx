// pages/paving/components/MobileThreeWeekAgendaAutoScroll.tsx
import React, { useEffect, useMemo, useRef } from "react";

type DayItem<TJob> = {
  iso: string; // "YYYY-MM-DD"
  title: string; // e.g. "Monday, February 9"
  jobs: TJob[];
};

type Props<TJob> = {
  /** Your 3-week days list in order (including days with 0 jobs). */
  days: DayItem<TJob>[];

  /** The currently selected day in the week strip (YYYY-MM-DD). */
  selectedDayISO: string;

  /**
   * Render each job card exactly like you already do today.
   * This component does NOT touch job UI logic.
   */
  renderJob: (job: TJob) => React.ReactNode;

  /**
   * If your 3-week list is inside a scroll container, pass its ref.
   * If you omit it, we will scroll the nearest scrollable parent by using scrollIntoView.
   */
  scrollContainerRef?: React.RefObject<HTMLElement>;

  /**
   * Set true only when:
   * - mobile
   * - and 3-week/agenda mode is active
   */
  enabled: boolean;

  /** Optional: offset for sticky headers (px). Default 0. */
  topOffsetPx?: number;
};

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * MobileThreeWeekAgendaAutoScroll
 * - Renders your 3-week agenda list grouped by day
 * - Auto-scrolls so selected day becomes the top section
 * - No changes to your job card behavior (Done/Delete etc.)
 */
export function MobileThreeWeekAgendaAutoScroll<TJob>({
  days,
  selectedDayISO,
  renderJob,
  scrollContainerRef,
  enabled,
  topOffsetPx = 0,
}: Props<TJob>) {
  const dayAnchorRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Keep lookup stable
  const dayIndexByISO = useMemo(() => {
    const m = new Map<string, number>();
    days.forEach((d, i) => m.set(d.iso, i));
    return m;
  }, [days]);

  useEffect(() => {
    if (!enabled) return;
    if (!selectedDayISO) return;

    // If the selected day isn't in the rendered 3-week range, do nothing.
    if (!dayIndexByISO.has(selectedDayISO)) return;

    const el = dayAnchorRefs.current[selectedDayISO];
    if (!el) return;

    // Let layout settle first (important when tapping quickly / state updates).
    const raf = requestAnimationFrame(() => {
      const container = scrollContainerRef?.current;

      // If we have an explicit scroll container, scroll it precisely.
      if (container) {
        const containerRect = container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();

        const currentScrollTop = container.scrollTop;
        const delta = elRect.top - containerRect.top;

        // Scroll so the day header is at top (minus optional offset).
        const nextTop = clamp(
          currentScrollTop + delta - topOffsetPx,
          0,
          container.scrollHeight,
        );

        container.scrollTo({ top: nextTop, behavior: "smooth" });
        return;
      }

      // Fallback: scroll the element into view in the page.
      // (This works if your scroll is the page or unknown container.)
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    return () => cancelAnimationFrame(raf);
  }, [enabled, selectedDayISO, scrollContainerRef, dayIndexByISO, topOffsetPx]);

  return (
    <div className="w-full">
      {days.map((d) => {
        return (
          <div
            key={d.iso}
            ref={(node) => {
              dayAnchorRefs.current[d.iso] = node;
            }}
            data-day-iso={d.iso}
            className="mb-3"
          >
            {/* Day header (keep same styling as your current list if you want) */}
            <div className="text-sm font-semibold text-slate-700 mb-2">
              {d.title}
            </div>

            {d.jobs.length === 0 ? (
              <div className="rounded-lg border bg-white px-3 py-2 text-sm text-slate-500">
                No jobs.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {d.jobs.map((job, idx) => (
                  <React.Fragment key={idx}>{renderJob(job)}</React.Fragment>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
