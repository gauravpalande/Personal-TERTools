import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildEditStoragePath,
  buildEditedPhotoDownloadName,
} from "./companyCamPhotoModalUtils";
import { sanitizeEditorDocument } from "./photoEditor";
import { downloadMediaFile } from "./projectPhotoDownload";

describe("companycam photo workflows", () => {
  it("builds stable upload and export filenames for edited photos", () => {
    const path = buildEditStoragePath(
      "proj-1",
      "daily uploads/before shot.JPG",
      new Date("2026-04-24T15:30:45.125Z"),
    );

    assert.equal(
      path,
      "proj-1/edits/2026-04-24T15-30-45-125Z__before_shot.png",
    );
    assert.equal(
      buildEditedPhotoDownloadName("before shot.JPG"),
      "before shot_edited.png",
    );
  });

  it("migrates legacy editor settings into sanitized edit documents", () => {
    const result = sanitizeEditorDocument(
      {
        brightness: 250,
        contrast: -10,
        saturation: 110,
        rotation: 90,
      },
      1600,
      900,
    );

    assert.equal(result.width, 900);
    assert.equal(result.height, 1600);
    assert.equal(result.brightness, 200);
    assert.equal(result.contrast, 0);
    assert.equal(result.saturation, 110);
    assert.deepEqual(result.rasterOps, [{ kind: "rotate", turns: 1 }]);
  });

  it("downloads the rendered image through a temporary object URL", async () => {
    const clicked: string[] = [];
    const appended: unknown[] = [];
    const removed: unknown[] = [];
    const revoked: string[] = [];

    const blob = new Blob(["test"], { type: "image/png" });
    const link = {
      href: "",
      download: "",
      rel: "",
      click() {
        clicked.push(this.download);
      },
    };

    Object.assign(globalThis, {
      fetch: async () =>
        ({
          ok: true,
          blob: async () => blob,
        }) as Response,
      window: {
        URL: {
          createObjectURL: () => "blob:test-url",
          revokeObjectURL: (value: string) => {
            revoked.push(value);
          },
        },
      },
      document: {
        body: {
          appendChild(node: unknown) {
            appended.push(node);
          },
          removeChild(node: unknown) {
            removed.push(node);
          },
        },
        createElement(tag: string) {
          assert.equal(tag, "a");
          return link;
        },
      },
    });

    await downloadMediaFile({
      url: "https://example.test/photo.png",
      filename: "photo.png",
    });

    assert.equal(link.href, "blob:test-url");
    assert.equal(link.rel, "noopener");
    assert.deepEqual(clicked, ["photo.png"]);
    assert.equal(appended.length, 1);
    assert.equal(removed.length, 1);
    assert.deepEqual(revoked, ["blob:test-url"]);
  });
});
