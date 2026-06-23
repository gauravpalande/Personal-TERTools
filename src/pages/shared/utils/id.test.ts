import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cryptoRandomId } from "./id";

describe("cryptoRandomId", () => {
  it("returns a non-empty client identifier", () => {
    assert.match(cryptoRandomId(), /^[a-z0-9-]+$/i);
  });

  it("does not reuse values across repeated calls", () => {
    const ids = new Set(Array.from({ length: 100 }, () => cryptoRandomId()));
    assert.equal(ids.size, 100);
  });
});
