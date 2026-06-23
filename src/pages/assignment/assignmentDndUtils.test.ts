import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyEmployeeAssignmentChange,
  validateEmployeeDrop,
} from "./assignmentDndUtils";

describe("assignment drag/drop workflow helpers", () => {
  it("blocks duplicate employee assignment into the same project", () => {
    const result = validateEmployeeDrop({
      employeeColumns: {},
      employeeId: "emp-1",
      empById: {},
      projectAssignments: [{ employee_id: "emp-1", project_id: "proj-1", notes: null }],
      projectCaps: {},
      projects: [{ id: "proj-1", name: "Alpha" } as any],
      toProjectId: "proj-1",
    });

    assert.equal(result.allowed, false);
  });

  it("blocks drops when the destination project role capacity is full", () => {
    const result = validateEmployeeDrop({
      employeeColumns: {
        "proj-1": [
          { id: "a", role: "Foreman" } as any,
          { id: "b", role: "Foreman" } as any,
        ],
      },
      employeeId: "emp-1",
      empById: {
        "emp-1": { id: "emp-1", role: "Foreman" } as any,
      },
      projectAssignments: [],
      projectCaps: {
        "proj-1": { FOREMAN: 2 } as any,
      },
      projects: [{ id: "proj-1", name: "Alpha" } as any],
      toProjectId: "proj-1",
    });

    assert.deepEqual(result, {
      allowed: false,
      alertMessage: '"Alpha" is at full capacity for FOREMAN (2).',
    });
  });

  it("moves an employee between projects while preserving destination notes", () => {
    const result = applyEmployeeAssignmentChange({
      assignmentNotes: {
        "proj-2::emp-1": " Bring laser level ",
      },
      employeeId: "emp-1",
      fromProjectId: "proj-1",
      projectAssignments: [
        { employee_id: "emp-1", project_id: "proj-1", notes: "old" },
      ],
      toProjectId: "proj-2",
    });

    assert.deepEqual(result.nextAssignments, [
      { employee_id: "emp-1", project_id: "proj-2", notes: "Bring laser level" },
    ]);
    assert.deepEqual(result.nextNotes, {
      "proj-2::emp-1": " Bring laser level ",
    });
  });

  it("removes stale notes when an employee is unassigned", () => {
    const result = applyEmployeeAssignmentChange({
      assignmentNotes: {
        "proj-1::emp-1": "night shift",
        "proj-2::emp-1": "other note",
      },
      employeeId: "emp-1",
      fromProjectId: "proj-1",
      projectAssignments: [
        { employee_id: "emp-1", project_id: "proj-1", notes: "night shift" },
      ],
      toProjectId: null,
    });

    assert.deepEqual(result.nextAssignments, []);
    assert.deepEqual(result.nextNotes, {
      "proj-2::emp-1": "other note",
    });
  });
});
