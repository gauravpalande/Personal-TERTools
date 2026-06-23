import React from "react";
import type { GridDay, JobsByDate } from "../types";

const DEFAULT_GRID_COLUMNS = "repeat(7, minmax(0,1fr))";
const EXPANDED_COLUMN = "minmax(0,1fr)";
const COLLAPSED_WEEKEND_COLUMN = "minmax(0,0.35fr)";
const NOTES_SECTION_DELIM = "\n\n---\n\n";
const NUM_CALENDAR_COLUMNS = 7;
const SUNDAY_INDEX = 0;
const SATURDAY_INDEX = 6;

/**
 * Compute grid columns so empty weekend columns can collapse slightly.
 */
export function computeGridTemplateColumns(
  gridDays: GridDay[],
  jobsByDate: JobsByDate,
): string {
  if (!gridDays.length) return DEFAULT_GRID_COLUMNS;

  const firstRow = gridDays.slice(0, NUM_CALENDAR_COLUMNS);
  const colSpecs: string[] = [];

  for (let col = 0; col < NUM_CALENDAR_COLUMNS; col++) {
    const day = firstRow[col]?.date;
    if (!day) {
      colSpecs.push(EXPANDED_COLUMN);
      continue;
    }

    if (!isWeekend(day)) {
      colSpecs.push(EXPANDED_COLUMN);
      continue;
    }

    let hasJobsOnColumn = false;
    for (
      let rowStart = col;
      rowStart < gridDays.length;
      rowStart += NUM_CALENDAR_COLUMNS
    ) {
      const cellDay = gridDays[rowStart]?.date;
      if (!cellDay) continue;
      const dateStr = toISODate(cellDay);
      if ((jobsByDate[dateStr] ?? []).length > 0) {
        hasJobsOnColumn = true;
        break;
      }
    }

    colSpecs.push(hasJobsOnColumn ? EXPANDED_COLUMN : COLLAPSED_WEEKEND_COLUMN);
  }

  return colSpecs.join(" ");
}

/**
 * Stop drag-and-drop sensors from hijacking text input interactions.
 */
export function stopDndPropagation(e: React.SyntheticEvent) {
  const ev = e as React.SyntheticEvent & {
    stopPropagation?: () => void;
  };
  ev.stopPropagation?.();
}

/**
 * Stop pointer-driven controls from triggering drag behaviors.
 */
export function stopDndPointer(e: React.SyntheticEvent) {
  const ev = e as React.SyntheticEvent & {
    preventDefault?: () => void;
    stopPropagation?: () => void;
  };
  ev.preventDefault?.();
  ev.stopPropagation?.();
}

/**
 * Parse the stored notes string into editable UI sections.
 */
export function parseNoteSections(raw: string | null | undefined): string[] {
  const value = (raw ?? "").replace(/\r\n/g, "\n");
  if (!value.trim()) return [""];

  const parts = value.split(NOTES_SECTION_DELIM);
  return parts.length ? [...parts] : [""];
}

/**
 * Serialize editable note sections back into the stored notes string.
 */
export function serializeNoteSections(parts: string[]): string {
  const cleaned = (parts ?? []).map((part) => (part ?? "").replace(/\r\n/g, "\n"));
  return (cleaned.length ? cleaned : [""]).join(NOTES_SECTION_DELIM);
}

/**
 * Convert a date into the YYYY-MM-DD string used by the paving schedule.
 */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isWeekend(date: Date): boolean {
  const dayOfWeek = date.getDay();
  return dayOfWeek === SUNDAY_INDEX || dayOfWeek === SATURDAY_INDEX;
}
