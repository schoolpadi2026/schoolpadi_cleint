import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useDemoFn } from "@/hooks/useDemoFn";
import { getSession, selectAcademicContext } from "@/lib/schoolService";
import { authApi, isApiAuth } from "@/lib/authApi";

const SchoolContext = createContext(null);

export function SchoolProvider({ children }) {
  const fetchSession = useDemoFn(async () => {
    if (!isApiAuth()) return getSession();
    const result = await authApi.me();
    const membership = result.membership && result.school ? { ...result.membership, school_archived: result.school.status !== "active", school: result.school, role_key: result.role?.key || "", role_name: result.role?.name || "Member", permissions: result.permissions || [], linkedStudentIds: [] } : null;
    const academicContext = result.academic_context ? { sessionId: result.academic_context.session_id, termId: result.academic_context.term_id, session: result.academic_context.session, term: result.academic_context.term, isActive: result.academic_context.is_active } : null;
    return { user: result.user, memberships: membership ? [membership] : [], membershipConflict: false, academicContext };
  });
  const [state, setState] = useState({ loading: true, user: null, memberships: [], membershipConflict: false, academicContext: null });
  const [error, setError] = useState(null);
  const refresh = useCallback(async () => {
    try {
      const data = await fetchSession();
      const active = (data.memberships || []).filter((membership) => membership.status === "active" && !membership.school_archived);
      const conflict = Boolean(data.membershipConflict || active.length > 1);
      setState({ loading: false, user: data.user, memberships: conflict ? [] : data.memberships || [], membershipConflict: conflict, academicContext: conflict ? null : data.academicContext || null });
      setError(null);
    } catch (err) {
      setState({ loading: false, user: null, memberships: [], membershipConflict: false, academicContext: null });
      setError(err);
    }
  }, [fetchSession]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const sync = () => refresh();
    window.addEventListener("schoolpadi-demo-data", sync);
    window.addEventListener("schoolpadi-demo-auth", sync);
    return () => {
      window.removeEventListener("schoolpadi-demo-data", sync);
      window.removeEventListener("schoolpadi-demo-auth", sync);
    };
  }, [refresh]);
  const activeMembership = useMemo(() => state.memberships.find((m) => m.status === "active" && !m.school_archived) || null, [state.memberships]);
  const can = useCallback((permission) => {
    if (!permission) return true;
    const permissions = activeMembership?.permissions || [];
    return permissions.includes("*") || permissions.includes(permission);
  }, [activeMembership]);
  const changeAcademicContext = useCallback(async (selection) => {
    if (isApiAuth()) throw new Error("Academic period selection is not available until the school data service is configured.");
    selectAcademicContext(selection);
    await refresh();
  }, [refresh]);
  const value = {
    loading: state.loading, error, user: state.user, memberships: state.memberships, membershipConflict: state.membershipConflict,
    activeMembership, school: activeMembership?.school || null, roleName: activeMembership?.role_name || "Member",
    roleKey: activeMembership?.role_key || "", permissions: activeMembership?.permissions || [],
    linkedStudentIds: activeMembership?.linkedStudentIds || [], schoolId: activeMembership?.school_id || null,
    hasWorkspace: Boolean(activeMembership), pendingMemberships: state.memberships.filter((m) => m.status !== "active"), academicContext: state.academicContext, changeAcademicContext, refresh, can,
  };
  return <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>;
}

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error("useSchool must be used inside <SchoolProvider>");
  return ctx;
}
