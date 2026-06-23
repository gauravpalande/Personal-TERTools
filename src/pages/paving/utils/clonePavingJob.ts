// pages/paving/utils/clonePavingJob.ts
import type { PavingJob } from "../types";

type CreateRepeatedJobInput = {
  sourceJob: PavingJob;
  targetDate: string; // yyyy-mm-dd
};

export function buildRepeatedPavingJob({
  sourceJob,
  targetDate,
}: CreateRepeatedJobInput) {
  return {
    project_id: sourceJob.project_id,
    scheduled_date: targetDate,
    foreman: sourceJob.foreman ?? null,
    project_notes: sourceJob.project_notes ?? null,
    is_done: false, // repeated future jobs should start incomplete
    project_name_snapshot: sourceJob.project_name_snapshot ?? null,
    job_color_hex: sourceJob.job_color_hex ?? null,
  };
}
