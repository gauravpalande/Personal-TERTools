/// <reference types="node" />

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildEditStoragePath,
  displayActorLabel,
} from "../src/components/companycam/companyCamPhotoModalUtils";
import {
  buildProjectPhotoPath,
  getPhotoLocationTooltip,
  groupItemsByUploadDate,
  initialsFromLabel,
  safeFilename,
} from "../src/components/companycam/projectPhotoUtils";
import type { MediaItem } from "../src/components/companycam/projectPhotoTypes";

test("safeFilename strips risky path characters and caps length", () => {
  const unsafe = "../bad path/<script>alert(1)</script>.jpg";
  const result = safeFilename(unsafe.repeat(10));

  assert.equal(result.includes("/"), false);
  assert.equal(result.includes("<"), false);
  assert.equal(result.includes(">"), false);
  assert.equal(result.length, 120);
});

test("buildProjectPhotoPath scopes uploads by project and section", () => {
  const now = new Date("2026-04-21T12:34:56.789Z");

  assert.equal(
    buildProjectPhotoPath("project-1", "dailies", "Daily Photo.jpg", now),
    "project-1/dailies/2026-04-21T12-34-56-789Z__Daily_Photo.jpg",
  );
});

test("buildEditStoragePath strips nested source paths", () => {
  const now = new Date("2026-04-21T12:34:56.789Z");

  assert.equal(
    buildEditStoragePath("project-1", "project-1/dailies/source photo.jpg", now),
    "project-1/edits/2026-04-21T12-34-56-789Z__source_photo.png",
  );
});

test("actor and initials helpers handle empty labels", () => {
  assert.equal(displayActorLabel({ name: "  ", email: "user@example.com" }), "user@example.com");
  assert.equal(displayActorLabel({}), "Unknown");
  assert.equal(initialsFromLabel("Jane Q Public"), "JQ");
  assert.equal(initialsFromLabel(""), "?");
});

test("location tooltip prefers address over generic GPS coordinates", () => {
  assert.equal(
    getPhotoLocationTooltip({
      photoLocationLabel: "Lat 10.000000, Lng 20.000000",
      projectLocationAddress: "123 Main St",
    }),
    "123 Main St",
  );
  assert.equal(
    getPhotoLocationTooltip({
      photoLocationLabel: "North gate",
      projectLocationAddress: "123 Main St",
    }),
    "North gate",
  );
});

test("groupItemsByUploadDate handles invalid dates and sorts newest first", () => {
  const base: Omit<MediaItem, "key" | "createdAt"> = {
    name: "photo.jpg",
    section: "project",
    kind: "image",
    url: "",
    uploaderLabel: "User",
  };

  const groups = groupItemsByUploadDate([
    { ...base, key: "old", createdAt: "2026-04-20T10:00:00Z" },
    { ...base, key: "new", createdAt: "2026-04-20T12:00:00Z" },
    { ...base, key: "bad", createdAt: "not-a-date" },
  ]);

  assert.equal(groups[0].key, "2026-04-20");
  assert.deepEqual(
    groups[0].items.map((item) => item.key),
    ["new", "old"],
  );
  assert.equal(groups[1].key, "unknown-date");
});
