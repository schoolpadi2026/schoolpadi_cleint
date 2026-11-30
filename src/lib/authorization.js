// Pure authorization helpers. No imports, so the server operations and the
// automated tests exercise exactly the same rules.
export const ALL_PERMISSIONS = "*";

export function hasPermission(permissions, required) {
  if (!required) return true;
  const list = Array.isArray(permissions) ? permissions : [];
  return list.includes(ALL_PERMISSIONS) || list.includes(required);
}

// Single decision used by every school server operation.
export function evaluateAccess({ membership, permissions, required }) {
  if (!membership) return { allowed: false, reason: "not_a_member" };
  if (membership.status !== "active")
    return { allowed: false, reason: "membership_inactive" };
  if (!hasPermission(permissions, required))
    return { allowed: false, reason: "missing_permission" };
  return { allowed: true, reason: "ok" };
}

// A caller may only hand out permissions it already holds.
export function ungrantedPermissions(grantorPermissions, grantedPermissions) {
  const grantor = Array.isArray(grantorPermissions) ? grantorPermissions : [];
  if (grantor.includes(ALL_PERMISSIONS)) return [];
  const granted = Array.isArray(grantedPermissions) ? grantedPermissions : [];
  return granted.filter((permission) => !grantor.includes(permission));
}

export function canGrantPermissions(grantorPermissions, grantedPermissions) {
  return (
    ungrantedPermissions(grantorPermissions, grantedPermissions).length === 0
  );
}

// Client-supplied filters can never widen the tenant boundary.
export function tenantFilter(filter, schoolId) {
  const safe = { ...(filter || {}) };
  delete safe.school_id;
  safe.school_id = schoolId;
  return safe;
}

export function isSchoolAccessible(status) {
  return !status || status === "active";
}
