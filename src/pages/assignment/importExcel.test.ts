import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseAssignmentExcelRows } from "./importExcel";

function buildHeaderRows() {
  return [
    ["", "", "", "Period Begin", "", "4/19/26"],
    ["", "#", "NAME", "PG", "SUN", "MON", "TUES", "WED", "THURS", "FRI", "SAT", "TOTAL"],
    ["", "", "", "", "4/19", "4/20", "4/21", "4/22", "4/23", "4/24", "4/25", "HOURS"],
    ["", "", "", "", "HRS / JOB #", "HRS / JOB #", "HRS / JOB #", "HRS / JOB #", "HRS / JOB #", "HRS / JOB #", "HRS / JOB #", ""],
  ];
}

describe("parseAssignmentExcelRows", () => {
  it("keeps parsing the legacy combined hours/job cell format", () => {
    const parsed = parseAssignmentExcelRows([
      ...buildHeaderRows(),
      ["0", "194", "Aldama, Ruben", "TM/OE", "", "8 OE 6295", "8 OE 6295", "8 OE 6295", "8 OE 6295", "7 OE 6295", "", "39.00"],
    ]);

    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].name, "Aldama, Ruben");
    assert.deepEqual(parsed[0].lastDayJobs, ["6295"]);
    assert.equal(parsed[0].weekHoursByJobNo["6295"], 39);
    assert.equal(parsed[0].noValidJobsButHasHours, false);
  });

  it("parses split job-row plus hours-row Excel format", () => {
    const parsed = parseAssignmentExcelRows([
      ...buildHeaderRows(),
      ["", "", "", "", "", "6295 OE", "6295 OE", "6295 OE", "6295 OE", "6295 OE", "", ""],
      ["0", "194", "Aldama, Ruben", "TM/OE", "", "8.5", "8.5", "8", "8", "8", "", "41.00"],
      ["", "", "", "", "", "6354", "4-5816 4-6360", "6400", "6365", "6295", "", ""],
      ["", "410", "Belmontes, Steve", "OE", "", "6", "8", "8", "8", "6", "", "36.00"],
    ]);

    const aldama = parsed.find((row) => row.name === "Aldama, Ruben");
    const belmontes = parsed.find((row) => row.name === "Belmontes, Steve");

    assert.ok(aldama);
    assert.deepEqual(aldama.lastDayJobs, ["6295"]);
    assert.equal(aldama.weekHoursByJobNo["6295"], 41);
    assert.equal(aldama.noValidJobsButHasHours, false);

    assert.ok(belmontes);
    assert.deepEqual(belmontes.lastDayJobs, ["6295"]);
    assert.equal(belmontes.weekHoursByJobNo["6354"], 6);
    assert.equal(belmontes.weekHoursByJobNo["5816"], 4);
    assert.equal(belmontes.weekHoursByJobNo["6360"], 4);
    assert.equal(belmontes.weekHoursByJobNo["6400"], 8);
    assert.equal(belmontes.weekHoursByJobNo["6365"], 8);
    assert.equal(belmontes.weekHoursByJobNo["6295"], 6);
  });
});
