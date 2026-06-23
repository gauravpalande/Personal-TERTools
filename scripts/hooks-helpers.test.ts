/// <reference types="node" />

import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUsPhone } from "../src/hooks/Assignments/projectSmsUtils";

test("normalizeUsPhone formats common US phone numbers", () => {
  assert.equal(normalizeUsPhone("(555) 123-4567"), "+15551234567");
  assert.equal(normalizeUsPhone("555.123.4567"), "+15551234567");
  assert.equal(normalizeUsPhone("1 555 123 4567"), "+15551234567");
});

test("normalizeUsPhone preserves already-prefixed dialable numbers", () => {
  assert.equal(normalizeUsPhone("+15551234567"), "+15551234567");
});

test("normalizeUsPhone rejects missing or incomplete phone numbers", () => {
  assert.equal(normalizeUsPhone(null), null);
  assert.equal(normalizeUsPhone(""), null);
  assert.equal(normalizeUsPhone("555-123"), null);
});
