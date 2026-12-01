export const DEFAULT_GRADING_SCALE = Object.freeze([
  Object.freeze({ grade: "A", min: 70, max: 100, remark: "Excellent", is_pass: true }),
  Object.freeze({ grade: "B", min: 60, max: 70, remark: "Very good", is_pass: true }),
  Object.freeze({ grade: "C", min: 50, max: 60, remark: "Good", is_pass: true }),
  Object.freeze({ grade: "D", min: 40, max: 50, remark: "Pass", is_pass: true }),
  Object.freeze({ grade: "E", min: 30, max: 40, remark: "Fair", is_pass: false }),
  Object.freeze({ grade: "F", min: 0, max: 30, remark: "Fail", is_pass: false }),
]);

export function gradeFor(total, scale = DEFAULT_GRADING_SCALE) {
  if (total === null || total === undefined || !Number.isFinite(Number(total))) {
    return { grade: "—", remark: "" };
  }
  const bands = Array.isArray(scale)
    ? scale.length ? scale : DEFAULT_GRADING_SCALE
    : [];
  const match = [...bands]
    .sort((a, b) => Number(b.min) - Number(a.min))
    .find((item) => Number(total) >= Number(item.min) && Number(total) <= Number(item.max));
  return match || { grade: "—", remark: "" };
}

export function totalScore(caScore, examScore) {
  return (Math.round(Number(caScore) * 100) + Math.round(Number(examScore) * 100)) / 100;
}

export function summarizeSubjectResults(rows, scale) {
  const subjects = new Map();
  for (const row of rows) {
    if (row.total === null || row.total === undefined) continue;
    const subject = row.subject_name || "Unknown";
    const summary = subjects.get(subject) || { subject, total: 0, entries: 0, passes: 0, classified: 0 };
    const score = Number(row.total);
    summary.total += score;
    summary.entries += 1;
    const band = gradeFor(score, scale);
    if (typeof band.is_pass === "boolean") {
      summary.classified += 1;
      if (band.is_pass) summary.passes += 1;
    }
    subjects.set(subject, summary);
  }
  return [...subjects.values()].map((summary) => ({
    subject: summary.subject,
    entries: summary.entries,
    average: summary.entries ? Math.round(summary.total / summary.entries * 10) / 10 : 0,
    passRate: summary.entries && summary.classified === summary.entries ? Math.round(summary.passes / summary.entries * 100) : null,
  })).sort((a, b) => b.average - a.average);
}
