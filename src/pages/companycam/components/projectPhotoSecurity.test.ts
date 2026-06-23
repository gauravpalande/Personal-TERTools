import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertProjectScopedStoragePath,
  sanitizeProjectPhotoCommentText,
  sanitizeProjectPhotoDescription,
  sanitizeProjectPhotoTaskText,
} from "./projectPhotoSecurity";

describe("projectPhotoSecurity", () => {
  it("normalizes stored free-form text without keeping control characters", () => {
    assert.equal(
      sanitizeProjectPhotoDescription("  Hello\r\nworld\u0000  "),
      "Hello\nworld",
    );
    assert.equal(
      sanitizeProjectPhotoCommentText("A\u0007B"),
      "AB",
    );
    assert.equal(
      sanitizeProjectPhotoTaskText("  Follow up\t\n"),
      "Follow up",
    );
  });

  it("accepts project-scoped storage paths for known sections", () => {
    assert.equal(
      assertProjectScopedStoragePath("project-1", "project-1/project/file.png"),
      "project-1/project/file.png",
    );
    assert.equal(
      assertProjectScopedStoragePath("project-1", "project-1/edits/file.png", {
        allowEdits: true,
      }),
      "project-1/edits/file.png",
    );
  });

  it("rejects traversal and cross-project storage paths", () => {
    assert.throws(
      () =>
        assertProjectScopedStoragePath(
          "project-1",
          "project-2/project/file.png",
        ),
      /outside the active project/i,
    );
    assert.throws(
      () =>
        assertProjectScopedStoragePath(
          "project-1",
          "project-1/project/../secret.png",
        ),
      /traversal/i,
    );
  });
});
