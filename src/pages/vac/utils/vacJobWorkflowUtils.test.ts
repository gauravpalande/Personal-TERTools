import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyVacJobEdit,
  buildVacJobSaveFields,
  buildVacJobSavedPayload,
  removeVacJob,
} from "./vacJobWorkflowUtils";

describe("vac job workflow helpers", () => {
  it("normalizes create form fields into a persisted vac job payload", () => {
    const result = buildVacJobSaveFields({
      description: " Mainline cleanout ",
      division: " Vacuum ",
      jobDate: "2026-04-24",
      location: " Lot 12 ",
      projectId: "proj-1",
      projectNameSnapshot: "Project One",
      status: " scheduled ",
    });

    assert.deepEqual(result, {
      project_id: "proj-1",
      job_date: "2026-04-24",
      scheduled_date: "2026-04-24",
      division: "Vacuum",
      location: "Lot 12",
      description: "Mainline cleanout",
      status: "scheduled",
      project_name_snapshot: "Project One",
    });
  });

  it("builds the saved payload shape used by create and edit callbacks", () => {
    const result = buildVacJobSavedPayload("job-1", {
      project_id: "proj-1",
      job_date: "2026-04-24",
      scheduled_date: "2026-04-24",
      division: "Vacuum",
      location: null,
      description: "Mainline cleanout",
      status: "completed",
      project_name_snapshot: "Project One",
    });

    assert.deepEqual(result, {
      id: "job-1",
      project_id: "proj-1",
      job_date: "2026-04-24",
      division: "Vacuum",
      location: null,
      description: "Mainline cleanout",
      status: "completed",
      project_name_snapshot: "Project One",
    });
  });

  it("applies edits and deletes against local vac job state", () => {
    const jobs = [
      { id: "job-1", status: "scheduled", location: null },
      { id: "job-2", status: "scheduled", location: "Yard" },
    ];

    const edited = applyVacJobEdit(jobs, "job-1", {
      status: "completed",
      location: "Lot 12",
    });
    const removed = removeVacJob(edited, "job-2");

    assert.deepEqual(edited, [
      { id: "job-1", status: "completed", location: "Lot 12" },
      { id: "job-2", status: "scheduled", location: "Yard" },
    ]);
    assert.deepEqual(removed, [
      { id: "job-1", status: "completed", location: "Lot 12" },
    ]);
  });
});
