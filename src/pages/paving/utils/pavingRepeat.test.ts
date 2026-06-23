import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getRepeatDates } from "./pavingRepeat";

describe("getRepeatDates", () => {
  it("returns an inclusive date range", () => {
    assert.deepEqual(getRepeatDates("2026-01-01", "2026-01-03", false), [
      "2026-01-01",
      "2026-01-02",
      "2026-01-03",
    ]);
  });

  it("skips weekends when requested", () => {
    assert.deepEqual(getRepeatDates("2026-01-02", "2026-01-05", true), [
      "2026-01-02",
      "2026-01-05",
    ]);
  });

  it("returns empty output for reversed ranges", () => {
    assert.deepEqual(getRepeatDates("2026-01-05", "2026-01-02", false), []);
  });
});
