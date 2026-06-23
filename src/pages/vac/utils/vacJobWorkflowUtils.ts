import type { VacJobEditPayload } from "../components/CreateVacJobDialog";

export type VacJobFormFields = {
  description: string;
  division: string;
  jobDate: string;
  location: string;
  projectId: string;
  projectNameSnapshot: string | null;
  status: string;
};

export type SavedVacJobFields = {
  description: string | null;
  division: string | null;
  job_date: string;
  project_id: string;
  project_name_snapshot: string | null;
  scheduled_date: string;
  location: string | null;
  status: string;
};

/**
 * Normalizes dialog input into the payload persisted for a Vac job.
 */
export function buildVacJobSaveFields(
  fields: VacJobFormFields,
): SavedVacJobFields {
  return {
    project_id: fields.projectId,
    job_date: fields.jobDate,
    scheduled_date: fields.jobDate,
    division: fields.division.trim() || null,
    location: fields.location.trim() || null,
    description: fields.description.trim() || null,
    status: fields.status.trim() || "scheduled",
    project_name_snapshot: fields.projectNameSnapshot,
  };
}

/**
 * Maps normalized form fields back into the dialog callback payload shape.
 */
export function buildVacJobSavedPayload(
  id: string,
  fields: SavedVacJobFields,
): VacJobEditPayload {
  return {
    id,
    project_id: fields.project_id,
    job_date: fields.job_date,
    division: fields.division,
    location: fields.location,
    description: fields.description,
    status: fields.status,
    project_name_snapshot: fields.project_name_snapshot,
  };
}

/**
 * Applies a partial edit to a local Vac job list.
 */
export function applyVacJobEdit<T extends { id: string }>(
  jobs: T[],
  jobId: string,
  patch: Partial<T>,
): T[] {
  return jobs.map((job) => (job.id === jobId ? { ...job, ...patch } : job));
}

/**
 * Removes a Vac job from a local list after delete confirmation succeeds.
 */
export function removeVacJob<T extends { id: string }>(
  jobs: T[],
  jobId: string,
): T[] {
  return jobs.filter((job) => job.id !== jobId);
}
