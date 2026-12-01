import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_GRADING_SCALE, gradeFor, summarizeSubjectResults, totalScore } from "../src/lib/grading.js";

test("zero is a scored value and receives its grade and remark", () => {
  assert.deepEqual(gradeFor(0, DEFAULT_GRADING_SCALE), {
    grade: "F", min: 0, max: 30, remark: "Fail", is_pass: false,
  });
  assert.equal(gradeFor(null, DEFAULT_GRADING_SCALE).grade, "—");
  assert.equal(totalScore(0, 0), 0);
  assert.equal(totalScore(0.29, 0.01), 0.3);
});

test("grade boundaries use the upper band and explicit custom pass statuses", () => {
  assert.equal(gradeFor(39.99).grade, "E");
  assert.equal(gradeFor(40).grade, "D");
  assert.equal(gradeFor(50).grade, "C");
  assert.equal(gradeFor(60).grade, "B");
  assert.equal(gradeFor(70).grade, "A");
  const custom = [{ grade: "S", min: 0, max: 100, remark: "Satisfactory", is_pass: true }];
  assert.equal(gradeFor(0, custom).remark, "Satisfactory");
});

test("pass rates follow explicit grade rules and stay unavailable without a school rule", () => {
  const scores = [
    { subject_name: "Maths", total: 0 },
    { subject_name: "Maths", total: 40 },
    { subject_name: "Legacy", total: 75 },
  ];
  const rows = summarizeSubjectResults(scores, DEFAULT_GRADING_SCALE);
  assert.equal(rows.find((row) => row.subject === "Maths").passRate, 50);
  assert.equal(rows.find((row) => row.subject === "Legacy").passRate, 100);
  const legacyScale = [{ grade: "Pass", min: 0, max: 100, remark: "Complete" }];
  assert.equal(summarizeSubjectResults([{ subject_name: "Legacy", total: 80 }], legacyScale)[0].passRate, null);
  assert.equal(summarizeSubjectResults([{ subject_name: "Maths", total: null }], DEFAULT_GRADING_SCALE).length, 0);
});
