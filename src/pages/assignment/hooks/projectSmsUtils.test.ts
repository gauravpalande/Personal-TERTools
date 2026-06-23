import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeUsPhone } from "./projectSmsUtils";

describe("normalizeUsPhone", () => {
  it("normalizes common US phone number formats", () => {
    assert.equal(normalizeUsPhone("(555) 123-4567"), "+15551234567");
    assert.equal(normalizeUsPhone("1 555 123 4567"), "+15551234567");
  });

  it("sanitizes valid international-style plus-prefixed input", () => {
    assert.equal(normalizeUsPhone("+1 (555) 123-4567"), "+15551234567");
  });

  it("rejects incomplete or extension-bearing input", () => {
    assert.equal(normalizeUsPhone("555-123"), null);
    assert.equal(normalizeUsPhone("+1 555 123 4567 ext 99"), null);
  });
});
