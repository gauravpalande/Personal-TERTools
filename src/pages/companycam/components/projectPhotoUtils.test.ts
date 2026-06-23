import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildProjectPhotoPath,
  safeFilename,
} from "./projectPhotoUtils";

describe("safeFilename", () => {
  it("removes path separators and shell-sensitive characters", () => {
    assert.equal(safeFilename("../bad/<script>.png"), ".._bad__script_.png");
  });

  it("returns a stable fallback when nothing readable remains", () => {
    assert.equal(safeFilename("////"), "file");
  });

  it("keeps generated storage paths scoped to project and section", () => {
    const path = buildProjectPhotoPath(
      "project-1",
      "project",
      "../photo.png",
      new Date("2026-01-02T03:04:05.006Z"),
    );

    assert.equal(path, "project-1/project/2026-01-02T03-04-05-006Z__.._photo.png");
  });
});
