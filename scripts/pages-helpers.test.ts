/// <reference types="node" />

import test from "node:test";
import assert from "node:assert/strict";
import {
  chunk,
  employeeSearchText,
  equipmentSearchText,
  getEquipmentId,
  normalizePersonName,
  normalizeSearch,
} from "../src/pages/assignment/assignmentPageHelpers";

test("assignment search helpers normalize whitespace and casing", () => {
  assert.equal(normalizeSearch("  Foreman  "), "foreman");
  assert.equal(normalizePersonName("  Jane   Doe  "), "jane doe");
});

test("assignment search helpers include fallback employee and equipment fields", () => {
  assert.equal(
    employeeSearchText({ full_name: "Alex Smith", primary_role: "FOREMAN" }),
    "alex smith foreman",
  );
  assert.equal(
    equipmentSearchText({
      eqpt_no: "P-12",
      make: "CAT",
      model: "AP1055",
      serial_number: "SN9",
    }),
    "p-12 cat ap1055 sn9",
  );
});

test("getEquipmentId supports alternate row id shapes", () => {
  assert.equal(getEquipmentId({ id: "a" }), "a");
  assert.equal(getEquipmentId({ equipment_id: "b" }), "b");
  assert.equal(getEquipmentId({ inventory_id: "c" }), "c");
  assert.equal(getEquipmentId({}), "");
});

test("chunk handles normal, empty, and invalid sizes", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([], 2), []);
  assert.deepEqual(chunk([1, 2], 0), [[1, 2]]);
});
