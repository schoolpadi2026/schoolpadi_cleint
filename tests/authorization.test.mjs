import test from "node:test";
import assert from "node:assert/strict";
import {
  canGrantPermissions,
  evaluateAccess,
  hasPermission,
  isSchoolAccessible,
  tenantFilter,
  ungrantedPermissions,
} from "../src/lib/authorization.js";

const active = (status = "active") => ({ status });

const PERMS = {
  proprietor: ["*"],
  administrator: [
    "students.view",
    "students.create",
    "students.edit",
    "students.delete",
    "students.import",
    "settings.view",
    "settings.edit",
    "roles.view",
    "roles.edit",
    "fees.view",
  ],
  teacher: [
    "students.view",
    "attendance.view",
    "attendance.create",
    "results.view",
    "results.create",
  ],
  bursar: [
    "fees.view",
    "fees.create",
    "fees.edit",
    "fees.record_payment",
    "students.view",
  ],
  parent: ["students.view", "attendance.view", "results.view", "fees.view"],
  viewer: ["students.view", "classes.view", "results.view"],
};

test("parent cannot create students", () => {
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: PERMS.parent,
      required: "students.create",
    }).allowed,
    false,
  );
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: PERMS.parent,
      required: "students.view",
    }).allowed,
    true,
  );
});

test("teacher cannot change school settings", () => {
  const decision = evaluateAccess({
    membership: active(),
    permissions: PERMS.teacher,
    required: "settings.edit",
  });
  assert.equal(decision.allowed, false);
  assert.equal(decision.reason, "missing_permission");
});

test("bursar cannot import students without the import permission", () => {
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: PERMS.bursar,
      required: "students.import",
    }).allowed,
    false,
  );
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: PERMS.administrator,
      required: "students.import",
    }).allowed,
    true,
  );
});

test("view-only role cannot delete records", () => {
  for (const required of [
    "students.delete",
    "classes.delete",
    "results.delete",
    "fees.delete",
  ]) {
    assert.equal(
      evaluateAccess({
        membership: active(),
        permissions: PERMS.viewer,
        required,
      }).allowed,
      false,
    );
  }
});

test("proprietor wildcard satisfies every action", () => {
  for (const required of [
    "students.create",
    "roles.delete",
    "settings.edit",
    "fees.record_payment",
  ]) {
    assert.equal(hasPermission(PERMS.proprietor, required), true);
  }
});

test("custom role cannot exceed the permissions of the role that created it", () => {
  const attempted = ["students.view", "students.create", "roles.delete"];
  assert.equal(canGrantPermissions(PERMS.teacher, attempted), false);
  assert.deepEqual(ungrantedPermissions(PERMS.teacher, attempted), [
    "students.create",
    "roles.delete",
  ]);
  assert.equal(canGrantPermissions(PERMS.administrator, attempted), false);
  assert.deepEqual(ungrantedPermissions(PERMS.administrator, attempted), [
    "roles.delete",
  ]);
  assert.equal(
    canGrantPermissions(PERMS.administrator, [
      "students.view",
      "students.create",
      "roles.edit",
    ]),
    true,
  );
  assert.equal(canGrantPermissions(PERMS.proprietor, ["*"]), true);
});

test("a non-proprietor cannot grant the wildcard permission", () => {
  assert.equal(canGrantPermissions(PERMS.administrator, ["*"]), false);
  assert.deepEqual(ungrantedPermissions(PERMS.administrator, ["*"]), ["*"]);
});

test("missing or inactive membership is refused before any permission check", () => {
  assert.equal(
    evaluateAccess({
      membership: null,
      permissions: PERMS.proprietor,
      required: "students.view",
    }).reason,
    "not_a_member",
  );
  assert.equal(
    evaluateAccess({
      membership: active("invited"),
      permissions: PERMS.proprietor,
      required: "students.view",
    }).reason,
    "membership_inactive",
  );
  assert.equal(
    evaluateAccess({
      membership: active("suspended"),
      permissions: PERMS.proprietor,
      required: null,
    }).reason,
    "membership_inactive",
  );
  assert.equal(
    evaluateAccess({ membership: active(), permissions: [], required: null })
      .allowed,
    true,
  );
});

test("a role with no permissions grants nothing", () => {
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: [],
      required: "students.view",
    }).allowed,
    false,
  );
  assert.equal(hasPermission(undefined, "students.view"), false);
});

test("tenant filter always wins over a client-supplied school id", () => {
  const query = tenantFilter(
    { school_id: "other-school", class_id: "c1" },
    "my-school",
  );
  assert.equal(query.school_id, "my-school");
  assert.equal(query.class_id, "c1");
  assert.equal(tenantFilter(undefined, "my-school").school_id, "my-school");
  assert.equal(tenantFilter({}, "my-school").school_id, "my-school");
});

test("archived schools are not accessible", () => {
  assert.equal(isSchoolAccessible("archived"), false);
  assert.equal(isSchoolAccessible("active"), true);
  assert.equal(isSchoolAccessible(undefined), true);
});

test("authorised operations still pass", () => {
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: PERMS.administrator,
      required: "students.create",
    }).allowed,
    true,
  );
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: PERMS.bursar,
      required: "fees.record_payment",
    }).allowed,
    true,
  );
  assert.equal(
    evaluateAccess({
      membership: active(),
      permissions: PERMS.teacher,
      required: "attendance.create",
    }).allowed,
    true,
  );
});
