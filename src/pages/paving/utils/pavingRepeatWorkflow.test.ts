import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildRepeatedPavingJob } from "./clonePavingJob";
import { getRepeatDates } from "./pavingRepeat";

describe("paving repeat workflow", () => {
  it("creates future repeated jobs that keep scheduling fields but reset completion", () => {
    const sourceJob = {
      project_id: "proj-1",
      scheduled_date: "2026-04-20",
      foreman: "Casey",
      project_notes: "Need roller after noon",
      is_done: true,
      project_name_snapshot: "Oak Street",
      job_color_hex: "#0a2a5e",
    } as any;

    const repeated = getRepeatDates("2026-04-20", "2026-04-22", false).map(
      (date) =>
        buildRepeatedPavingJob({
          sourceJob,
          targetDate: date,
        }),
    );

    assert.deepEqual(repeated, [
      {
        project_id: "proj-1",
        scheduled_date: "2026-04-20",
        foreman: "Casey",
        project_notes: "Need roller after noon",
        is_done: false,
        project_name_snapshot: "Oak Street",
        job_color_hex: "#0a2a5e",
      },
      {
        project_id: "proj-1",
        scheduled_date: "2026-04-21",
        foreman: "Casey",
        project_notes: "Need roller after noon",
        is_done: false,
        project_name_snapshot: "Oak Street",
        job_color_hex: "#0a2a5e",
      },
      {
        project_id: "proj-1",
        scheduled_date: "2026-04-22",
        foreman: "Casey",
        project_notes: "Need roller after noon",
        is_done: false,
        project_name_snapshot: "Oak Street",
        job_color_hex: "#0a2a5e",
      },
    ]);
  });

  it("supports weekday-only repeat ranges for multi-day schedules", () => {
    assert.deepEqual(
      getRepeatDates("2026-04-24", "2026-04-28", true),
      ["2026-04-24", "2026-04-27", "2026-04-28"],
    );
  });
});
