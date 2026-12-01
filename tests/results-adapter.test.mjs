import test from "node:test";
import assert from "node:assert/strict";
import { chooseResultsSource, flattenResultSheets, rosterForResultSheet, scoresForResultSheet } from "../src/lib/resultsAdapter.js";

test("API results flatten only backend sheets and carry their workflow metadata", () => {
  const backend = [{ id: "sheet-1", class_id: "live-class", subject_id: "live-subject", status: "submitted", results: [{ student_id: "live-student", ca_score: 10, exam_score: 20 }] }];
  const rows = flattenResultSheets(chooseResultsSource(true, backend, [{ student_id: "demo-student" }]));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].student_id, "live-student");
  assert.equal(rows[0].class_id, "live-class");
  assert.equal(rows[0].status, "submitted");
});

test("API results never substitute demo rows when the backend has no results", () => {
  assert.deepEqual(chooseResultsSource(true, [], [{ student_id: "demo-only" }]), []);
  assert.deepEqual(flattenResultSheets(chooseResultsSource(true, null, [{ student_id: "demo-only" }])), []);
});

test("demo mode keeps using its existing demo result rows", () => {
  const demoRows = [{ student_id: "demo-student", status: "draft" }];
  assert.equal(chooseResultsSource(false, [{ student_id: "live-student" }], demoRows), demoRows);
});

test("captured roster and score map follow the selected sheet without retaining a prior sheet", () => {
  const firstSheet = { id: "sheet-1", roster: [
    { student_id: "student-a", full_name: "Ada A", current_status: "inactive", result: { id: "result-a", ca_score: 0, exam_score: 0, status: "draft" } },
    { student_id: "student-b", full_name: "Ben B", result: null },
  ] };
  const nextSheet = { id: "sheet-2", roster: [
    { student_id: "student-c", full_name: "Cy C", result: { id: "result-c", ca_score: 10, exam_score: 20, status: "draft" } },
  ] };
  assert.deepEqual(rosterForResultSheet(firstSheet, [{ id: "new-enrollee", status: "active" }]).map((row) => row.id), ["student-a", "student-b"]);
  assert.deepEqual(Object.keys(scoresForResultSheet(firstSheet)), ["student-a"]);
  assert.deepEqual(Object.keys(scoresForResultSheet(nextSheet)), ["student-c"]);
  assert.deepEqual(scoresForResultSheet(null), {});
  assert.deepEqual(rosterForResultSheet(null, [
    { id: "active", status: "active" }, { id: "withdrawn", status: "withdrawn" },
  ]).map((row) => row.id), ["active"]);
});

test("partial captured scores return blanks for explicitly cleared score components", () => {
  const scores = scoresForResultSheet({ roster: [
    { student_id: "partial", result: { id: "saved-partial", ca_score: null, exam_score: 18, remark: null, status: "draft" } },
  ] });
  assert.deepEqual(scores.partial, { id: "saved-partial", ca: "", exam: 18, status: "draft", remark: null });
});
