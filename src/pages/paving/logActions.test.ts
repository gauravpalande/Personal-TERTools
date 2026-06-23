import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizePavingLogAction } from "./logActions";

describe("normalizePavingLogAction", () => {
  it("normalizes case and whitespace from database values", () => {
    assert.equal(normalizePavingLogAction(" mark_done "), "MARK_DONE");
  });

  it("preserves COLOR_CHANGE instead of degrading it to MOVE", () => {
    assert.equal(normalizePavingLogAction("color_change"), "COLOR_CHANGE");
  });

  it("falls back safely for null and unexpected values", () => {
    assert.equal(normalizePavingLogAction(null), "MOVE");
    assert.equal(normalizePavingLogAction("<script>alert(1)</script>"), "MOVE");
  });
});
