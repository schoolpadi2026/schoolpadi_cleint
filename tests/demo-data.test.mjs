import test from "node:test";
import assert from "node:assert/strict";
import {
  approveResults,
  dashboardSummary,
  deleteResource,
  getDemoData,
  getAcademicContext,
  getSession,
  listResource,
  inviteMember,
  markNotificationsRead,
  recordPayment,
  registerSchool,
  reportCardData,
  resetDemoData,
  saveAttendance,
  saveResource,
  selectAcademicContext,
  setAcademicSessionStatus,
  studentProfile,
} from "../src/lib/demo-data.js";

test("demo seed relates students, classes, parents and fee statements", () => {
  resetDemoData();
  const data = getDemoData();
  const student = data.students.find((row) => row.id === "stu-001");
  assert.equal(data.classes.find((row) => row.id === student.class_id).name, student.class_name);
  assert.equal(data.studentFees.find((row) => row.student_id === student.id).class_name, student.class_name);
  assert.equal(studentProfile({ studentId: student.id }).parents[0].email, student.parent_email);
});

test("resource search and CRUD operate on the local dataset", () => {
  resetDemoData();
  const found = listResource({ resource: "students", search: "Amara", limit: 10 });
  assert.equal(found.items.length, 1);
  const created = saveResource({ resource: "students", record: { first_name: "Khadija", last_name: "Musa", full_name: "Khadija Musa", class_name: "Primary 3", class_id: "class-primary-3" } });
  assert.equal(listResource({ resource: "students", search: "Khadija" }).items[0].id, created.id);
  deleteResource({ resource: "students", id: created.id });
  assert.equal(listResource({ resource: "students", search: "Khadija" }).items.length, 0);
});

test("client-selected school filters and write fields cannot change the account workspace", () => {
  resetDemoData();
  const filtered = listResource({ resource: "students", filter: { school_id: "attacker-school" }, limit: 100 });
  assert.equal(filtered.items.length, getDemoData().students.length);
  const saved = saveResource({ resource: "students", record: { first_name: "Scope", last_name: "Check", school_id: "attacker-school" } });
  assert.equal(saved.school_id, "school-greenfield");
  assert.equal(listResource({ resource: "students", filter: { school_id: "attacker-school" } }).items.length, getDemoData().students.length);
  assert.ok(listResource({ resource: "students", limit: 100 }).items.every((student) => student.school_id === "school-greenfield"));
  getDemoData().students.push({ id: "foreign-student", school_id: "another-school", full_name: "Foreign Record" });
  assert.equal(listResource({ resource: "students", limit: 100 }).items.some((student) => student.id === "foreign-student"), false);
  assert.throws(() => saveResource({ resource: "students", record: { id: "foreign-student", full_name: "Modified" } }), /outside this school workspace/);
  assert.throws(() => deleteResource({ resource: "students", id: "foreign-student" }), /outside this school workspace/);
});

test("legacy accounts with multiple school memberships fail closed", async () => {
  const isolated = await import(`../src/lib/demo-data.js?conflict=${Date.now()}`);
  isolated.resetDemoData();
  const data = isolated.getDemoData();
  data.memberships.push({ ...data.memberships[0], id: "legacy-second-membership", school_id: "another-school" });
  assert.equal(isolated.getSession().membershipConflict, true);
  assert.deepEqual(isolated.getSession().memberships, []);
  assert.throws(() => isolated.listResource({ resource: "students" }), /conflicting school memberships/);
});

test("school registration is one-time and invitations remain pending with a grant ceiling", () => {
  resetDemoData();
  assert.throws(() => registerSchool({ school: { name: "Another school" } }), /already belongs to a school/);
  const invited = inviteMember({ email: "new.teacher@example.ng", fullName: "New Teacher", kind: "staff", roleKey: "teacher" });
  assert.equal(invited.status, "invited");
  assert.equal(invited.school_id, "school-greenfield");
  assert.throws(() => inviteMember({ email: "second.teacher@example.ng", roleKey: "proprietor" }), /Proprietor access/);
  assert.throws(() => inviteMember({ email: "new.teacher@example.ng", roleKey: "teacher" }), /already belongs to or has an invitation/);
  assert.equal(getSession().memberships.length, 1);
});

test("demo payment success updates balances while decline leaves them unchanged", () => {
  resetDemoData();
  const before = getDemoData().studentFees.find((row) => row.student_id === "stu-001").balance;
  const success = recordPayment({ studentId: "stu-001", amount: 5000 });
  assert.equal(success.status, "successful");
  assert.equal(getDemoData().studentFees.find((row) => row.student_id === "stu-001").balance, before - 5000);
  const failed = recordPayment({ studentId: "stu-001", amount: 5000, reference: "DECLINE" });
  assert.equal(failed.status, "failed");
  assert.equal(getDemoData().studentFees.find((row) => row.student_id === "stu-001").balance, before - 5000);
});

test("report cards and dashboard summary derive from shared sample records", () => {
  resetDemoData();
  const card = reportCardData({ studentId: "stu-001", classId: "class-primary-5", session: "2025/2026", term: "Second Term" });
  assert.equal(card.student.full_name, "Amara Okafor");
  assert.equal(card.results.length, 3);
  assert.ok(card.totalScore > 0);
  const summary = dashboardSummary({ schoolId: "school-greenfield" });
  assert.equal(summary.counts.students, getDemoData().students.length);
  assert.equal(summary.counts.staff, getDemoData().staff.length);
});

test("result approval and notification read state persist in the demo store", () => {
  resetDemoData();
  approveResults({ classId: "class-primary-5" });
  assert.ok(getDemoData().results.filter((row) => row.class_id === "class-primary-5").every((row) => row.status === "approved"));
  markNotificationsRead({ ids: ["notification-001"] });
  assert.equal(getDemoData().notifications.find((row) => row.id === "notification-001").read, true);
  assert.equal(getDemoData().notifications.find((row) => row.id === "notification-002").read, false);
});

test("academic selection scopes attendance, results, fees and payments to the chosen period", () => {
  resetDemoData();
  const original = getAcademicContext();
  assert.equal(original.session, "2025/2026");
  assert.equal(original.term, "Second Term");
  const nextSession = saveResource({ resource: "sessions", record: {
    name: "2026/2027",
    status: "active",
    current_term: "First Term",
    terms: ["First Term", "Second Term", "Third Term"],
    term_statuses: { "First Term": "active", "Second Term": "closed", "Third Term": "closed" },
  } });
  assert.throws(() => saveResource({ resource: "sessions", record: { name: "2026/2027", terms: ["First Term"] } }), /already exists/);
  selectAcademicContext({ sessionId: nextSession.id, term: "First Term" });
  assert.equal(getAcademicContext().isActive, true);

  saveResource({ resource: "results", record: { student_id: "stu-001", student_name: "Amara Okafor", class_id: "class-primary-5", class_name: "Primary 5", subject_id: "sub-maths", subject_name: "Mathematics", ca_score: 30, exam_score: 50 } });
  saveAttendance({ classId: "class-primary-5", className: "Primary 5", date: "2026-09-10", records: [{ student_id: "stu-001", student_name: "Amara Okafor", status: "present" }] });
  saveResource({ resource: "studentFees", record: { student_id: "stu-001", student_name: "Amara Okafor", amount_due: 3000, amount: 3000, amount_paid: 0, balance: 3000 } });
  recordPayment({ studentId: "stu-001", amount: 1000, paidOn: "2026-09-10" });

  assert.equal(listResource({ resource: "results", limit: 100 }).items.length, 1);
  assert.equal(listResource({ resource: "attendance", limit: 100 }).items.length, 1);
  assert.equal(listResource({ resource: "studentFees", limit: 100 }).items[0].balance, 2000);
  assert.equal(listResource({ resource: "payments", limit: 100 }).items.length, 1);

  selectAcademicContext({ sessionId: "session-2025", term: "Second Term" });
  assert.equal(listResource({ resource: "results", limit: 100 }).items.length, 18);
  assert.equal(listResource({ resource: "attendance", limit: 100 }).items.length, 6);
  assert.equal(listResource({ resource: "payments", limit: 100 }).items.length, 6);
});

test("closed sessions and terms are read-only for period based records", () => {
  resetDemoData();
  selectAcademicContext({ sessionId: "session-2025", term: "First Term" });
  assert.equal(getAcademicContext().isActive, false);
  assert.throws(() => saveResource({ resource: "results", record: { student_id: "stu-001", ca_score: 20, exam_score: 30 } }), /term is closed/);
  assert.throws(() => saveAttendance({ classId: "class-primary-5", date: "2026-09-10", records: [] }), /term is closed/);
  assert.throws(() => recordPayment({ studentId: "stu-001", amount: 1000 }), /term is closed/);

  const nextSession = saveResource({ resource: "sessions", record: { name: "2026/2027", status: "active", current_term: "First Term", terms: ["First Term"], term_statuses: { "First Term": "active" } } });
  setAcademicSessionStatus({ sessionId: nextSession.id, status: "closed" });
  selectAcademicContext({ sessionId: nextSession.id, term: "First Term" });
  assert.equal(getAcademicContext().isActive, false);
  assert.throws(() => saveResource({ resource: "results", record: { student_id: "stu-001", ca_score: 20, exam_score: 30 } }), /session is closed/);
});

test("record changes survive a fresh module read through localStorage", async () => {
  const previousWindow = globalThis.window;
  const previousCustomEvent = globalThis.CustomEvent;
  const values = new Map();
  globalThis.CustomEvent = class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
    dispatchEvent() {},
  };
  try {
    const freshStore = await import(`../src/lib/demo-data.js?persist=${Date.now()}`);
    freshStore.resetDemoData();
    freshStore.saveResource({ resource: "announcements", record: { title: "Saved locally", body: "This record should persist." } });
    freshStore.selectAcademicContext({ sessionId: "session-2025", term: "First Term" });
    const reloadedStore = await import(`../src/lib/demo-data.js?reload=${Date.now()}`);
    assert.equal(reloadedStore.listResource({ resource: "announcements", search: "Saved locally" }).items.length, 1);
    assert.equal(reloadedStore.getAcademicContext().term, "First Term");
  } finally {
    if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
    if (previousCustomEvent === undefined) delete globalThis.CustomEvent; else globalThis.CustomEvent = previousCustomEvent;
  }
});

test("teacher and parent demo accounts see only their assigned student records", () => {
  const previousWindow = globalThis.window;
  const previousLocalStorage = globalThis.localStorage;
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
  globalThis.localStorage = storage;
  globalThis.window = { localStorage: storage };
  try {
    resetDemoData();
    values.set("schoolpadi-demo-user", JSON.stringify({ id: "teacher", email: "teacher1@greenfield.edu.ng", full_name: "Aisha Yusuf" }));
    const teacherStudents = listResource({ schoolId: "school-greenfield", resource: "students", limit: 100 }).items;
    assert.ok(teacherStudents.length > 0);
    const assignedClassIds = new Set(getDemoData().classSubjects.filter((row) => row.teacher_email === "teacher1@greenfield.edu.ng").map((row) => row.class_id));
    assert.ok(teacherStudents.every((student) => assignedClassIds.has(student.class_id)));
    values.set("schoolpadi-demo-user", JSON.stringify({ id: "parent", email: "parent1@example.ng", full_name: "Ada Okafor" }));
    const parentStudents = listResource({ schoolId: "school-greenfield", resource: "students", limit: 100 }).items;
    assert.deepEqual(parentStudents.map((student) => student.id), ["stu-001"]);
    const parentFees = listResource({ schoolId: "school-greenfield", resource: "studentFees", limit: 100 }).items;
    assert.deepEqual(parentFees.map((fee) => fee.student_id), ["stu-001"]);
  } finally {
    if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
    if (previousLocalStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage = previousLocalStorage;
  }
});
