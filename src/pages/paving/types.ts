import type { ProjectLite } from "../shared/projectTypes";

/**
 * Paving schedule job as rendered on the Paving calendar.
 */
export interface PavingJob {
  id: string;
  project_id: string;
  scheduled_date: string | null;
  foreman: string | null;
  is_done: boolean;
  project_notes: string | null;
  project_name_snapshot: string | null;
  project?: ProjectLite;
  job_color_hex?: string | null;
}

/** Jobs grouped by ISO schedule date for O(1) calendar-day lookup. */
export type JobsByDate = Record<string, PavingJob[]>;

/** Calendar grid cell metadata shared by desktop month and mobile week views. */
export interface GridDay {
  date: Date;
  inMonth: boolean;
}

export const PAVING_LOG_ACTIONS = [
  "ADD",
  "MOVE",
  "MARK_DONE",
  "MARK_UNDONE",
  "DELETE",
  "COLOR_CHANGE",
] as const;

export type PavingLogAction = (typeof PAVING_LOG_ACTIONS)[number];

/**
 * Schedule change log item displayed in the shared change-log drawer.
 */
export interface PavingLogEntry {
  id: string;
  at: string;
  actor?: string | null;
  jobId: string;
  jobTitle: string;
  action: PavingLogAction;
  fromValue: string | null;
  toValue: string | null;
  source: "local" | "realtime";
  projectId?: string | null;
  projectName?: string | null;
}
