import type {
  GridDay,
  JobsByDate,
  PavingJob,
  PavingLogEntry,
} from "../paving/types";

/**
 * Vac schedule jobs currently share the calendar rendering contract with
 * Paving jobs while adding Vac-specific fields at the hook/component layer.
 */
export type VacJob = PavingJob & {
  division?: string | null;
  location?: string | null;
  description?: string | null;
  status?: string | null;
};

export type VacJobsByDate = JobsByDate;
export type VacGridDay = GridDay;
export type VacLogEntry = PavingLogEntry;
