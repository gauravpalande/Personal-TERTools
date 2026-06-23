import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clearCachedResource,
  getCachedResource,
} from "./resourceCache";

describe("resourceCache", () => {
  it("reuses fresh cached values for repeated lookups", async () => {
    clearCachedResource("resource-cache:test:fresh");
    let calls = 0;

    const first = await getCachedResource(
      "resource-cache:test:fresh",
      60_000,
      async () => {
        calls += 1;
        return { ok: true };
      },
    );
    const second = await getCachedResource(
      "resource-cache:test:fresh",
      60_000,
      async () => {
        calls += 1;
        return { ok: false };
      },
    );

    assert.equal(calls, 1);
    assert.deepEqual(first, { ok: true });
    assert.deepEqual(second, { ok: true });
  });

  it("deduplicates concurrent loads for the same key", async () => {
    clearCachedResource("resource-cache:test:pending");
    let calls = 0;

    const [first, second] = await Promise.all([
      getCachedResource("resource-cache:test:pending", 60_000, async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "shared";
      }),
      getCachedResource("resource-cache:test:pending", 60_000, async () => {
        calls += 1;
        return "duplicate";
      }),
    ]);

    assert.equal(calls, 1);
    assert.equal(first, "shared");
    assert.equal(second, "shared");
  });
});
