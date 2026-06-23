import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildEquipmentLabel,
  formatTimeToAmPm,
  getItemIdFromDraggable,
  normRole,
} from "./assignmentHelpers";
import { projectSearchText } from "../assignmentPageHelpers";

describe("assignmentHelpers", () => {
  it("normalizes known role labels into capacity codes", () => {
    assert.equal(normRole("Operating Engineer Foreman"), "FM");
    assert.equal(normRole("Vac Truck Driver"), "OP");
  });

  it("keeps unknown role text visible instead of dropping it", () => {
    assert.equal(normRole("Surveyor"), "SURVEYOR");
  });

  it("builds readable equipment labels with fallbacks", () => {
    assert.equal(buildEquipmentLabel({ eqpt_no: "12", model: "F150", make: "Ford" }), "12 - F150 - Ford");
    assert.equal(buildEquipmentLabel({ category_name: "Trailer" }), "Trailer");
  });

  it("extracts draggable ids and formats simple times", () => {
    assert.equal(getItemIdFromDraggable("emp:abc"), "abc");
    assert.equal(formatTimeToAmPm("00:05:00"), "12:05 AM");
    assert.equal(formatTimeToAmPm("13:30"), "1:30 PM");
  });

  it("builds project search text from name, number, and location fields", () => {
    const text = projectSearchText({
      name: "Alpha Lane",
      job_number: "070123",
      location_address: "123 Main St",
    });

    assert.match(text, /alpha lane/);
    assert.match(text, /070123/);
    assert.match(text, /123 main st/);
  });
});
