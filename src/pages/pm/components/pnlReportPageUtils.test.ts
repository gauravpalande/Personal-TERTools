import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyPnlRowPatch,
  blankRow,
  buildTemporaryPnlRowId,
  removePnlRow,
  sanitizeReturnTo,
} from "./pnlReportPageUtils";

describe("pnlReportPageUtils", () => {
  it("accepts safe internal return paths and rejects pnl/self links", () => {
    assert.equal(sanitizeReturnTo("/project-management"), "/project-management");
    assert.equal(sanitizeReturnTo("/pnl/abc"), "");
    assert.equal(sanitizeReturnTo("https://example.com"), "");
  });

  it("builds temporary ids with the expected prefix", () => {
    assert.match(buildTemporaryPnlRowId(), /^tmp_[a-z0-9-]+$/i);
  });

  it("creates blank rows with zeroed numeric fields", () => {
    const row = blankRow("employee-1", 3);
    assert.equal(row.employee_id, "employee-1");
    assert.equal(row.row_order, 3);
    assert.equal(row.contract_amount, 0);
    assert.equal(row.cors_amount, 0);
  });

  it("applies row edits without disturbing neighboring rows", () => {
    const result = applyPnlRowPatch(
      [
        { ...blankRow("employee-1", 0), id: "row-1", job_name: "Before" },
        { ...blankRow("employee-1", 1), id: "row-2", job_name: "Keep" },
      ],
      "row-1",
      { job_name: "After", contract_amount: 2500 },
    );

    assert.equal(result[0]?.job_name, "After");
    assert.equal(result[0]?.contract_amount, 2500);
    assert.equal(result[1]?.job_name, "Keep");
  });

  it("keeps a placeholder row when the final pnl row is deleted", () => {
    const result = removePnlRow(
      [{ ...blankRow("employee-1", 0), id: "row-1" }],
      "row-1",
      "employee-1",
    );

    assert.equal(result.length, 1);
    assert.equal(result[0]?.employee_id, "employee-1");
    assert.match(result[0]?.id ?? "", /^tmp_/);
  });
});
