import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildArchivedProjectHistoryMap,
  filterArchivedProjectHistoryToEmployeeIds,
  type ArchivedProjectHistoryLogRow,
} from "./archivePageUtils";

describe("buildArchivedProjectHistoryMap", () => {
  it("collects unique employee and equipment history per archived project", () => {
    const rows: ArchivedProjectHistoryLogRow[] = [
      {
        target_id: "emp-1",
        target_name: "Alice",
        target_type: "EMPLOYEE",
        from_project_id: null,
        to_project_id: "proj-1",
      },
      {
        target_id: "eq-1",
        target_name: "Truck 12",
        target_type: "EQUIPMENT",
        from_project_id: null,
        to_project_id: "proj-1",
      },
      {
        target_id: "emp-1",
        target_name: "Alice",
        target_type: "EMPLOYEE",
        from_project_id: "proj-1",
        to_project_id: null,
      },
      {
        target_id: "emp-2",
        target_name: "Bob",
        target_type: "EMPLOYEE",
        from_project_id: "proj-2",
        to_project_id: "proj-1",
      },
    ];

    const history = buildArchivedProjectHistoryMap(["proj-1"], rows);

    assert.deepEqual(history["proj-1"]?.employees, [
      { id: "emp-1", name: "Alice" },
      { id: "emp-2", name: "Bob" },
    ]);
    assert.deepEqual(history["proj-1"]?.equipment, [
      { id: "eq-1", name: "Truck 12" },
    ]);
  });

  it("keeps histories scoped to matching archived projects", () => {
    const rows: ArchivedProjectHistoryLogRow[] = [
      {
        target_id: "emp-1",
        target_name: "Alice",
        target_type: "EMPLOYEE",
        from_project_id: null,
        to_project_id: "proj-1",
      },
      {
        target_id: "eq-2",
        target_name: "Paver",
        target_type: "EQUIPMENT",
        from_project_id: null,
        to_project_id: "proj-2",
      },
    ];

    const history = buildArchivedProjectHistoryMap(["proj-1"], rows);

    assert.deepEqual(history["proj-1"]?.employees, [
      { id: "emp-1", name: "Alice" },
    ]);
    assert.deepEqual(history["proj-1"]?.equipment, []);
  });

  it("filters archived employee history down to selected employee ids", () => {
    const history = buildArchivedProjectHistoryMap(["proj-1"], [
      {
        target_id: "emp-1",
        target_name: "Alice",
        target_type: "EMPLOYEE",
        from_project_id: null,
        to_project_id: "proj-1",
      },
      {
        target_id: "emp-2",
        target_name: "Bob",
        target_type: "EMPLOYEE",
        from_project_id: null,
        to_project_id: "proj-1",
      },
      {
        target_id: "eq-1",
        target_name: "Truck 12",
        target_type: "EQUIPMENT",
        from_project_id: null,
        to_project_id: "proj-1",
      },
    ]);

    const filtered = filterArchivedProjectHistoryToEmployeeIds(
      history,
      new Set(["emp-2"]),
    );

    assert.deepEqual(filtered["proj-1"]?.employees, [
      { id: "emp-2", name: "Bob" },
    ]);
    assert.deepEqual(filtered["proj-1"]?.equipment, [
      { id: "eq-1", name: "Truck 12" },
    ]);
  });
});
