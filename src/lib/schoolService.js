import * as demoService from "@/lib/demo-data";
import { apiRequest, authApi, isApiAuth } from "@/lib/authApi";

const apiResources = new Set(["students", "parents", "parentStudents", "staff", "classes", "subjects", "classSubjects", "sessions", "terms", "school", "admissions", "attendance"]);
const unwrap = (result) => result?.data;
const without = (record, keys) => Object.fromEntries(Object.entries(record || {}).filter(([key]) => !keys.includes(key)));

function queryString({ filter, search, sort, limit, cursor } = {}) {
  const query = new URLSearchParams();
  if (filter && Object.keys(filter).length) query.set("filter", JSON.stringify(filter));
  if (search) query.set("search", search);
  if (sort) query.set("sort", sort);
  if (limit) query.set("limit", String(limit));
  if (cursor) query.set("cursor", String(cursor));
  return query.size ? `?${query}` : "";
}

async function apiList(resource, options = {}) {
  const path = resource === "admissions" ? "/admissions" : resource === "attendance" ? "/attendance" : `/resources/${resource}`;
  const queryOptions = resource === "attendance" ? { ...options, filter: undefined } : options;
  let query = queryString(queryOptions);
  if (resource === "attendance") {
    const params = new URLSearchParams();
    if (options.filter?.date) params.set("date", options.filter.date);
    if (options.filter?.class_id) params.set("class_id", options.filter.class_id);
    if (options.limit) params.set("limit", String(options.limit));
    query = params.size ? `?${params}` : "";
  }
  const response = await apiRequest(`${path}${query}`, { csrf: false });
  return unwrap(response) || { items: [], total: 0, has_more: false, next_cursor: null };
}

function cleanForApi(resource, record) {
  const common = ["id", "school_id", "created_date", "updated_date"];
  const excluded = {
    students: [...common, "full_name", "class_name", "session"],
    parents: [...common, "children_count", "children"],
    staff: [...common, "role_name"],
    classes: [...common, "class_teacher_name", "class_teacher_email", "session", "students"],
    subjects: [...common, "assignments"],
    classSubjects: [...common, "class_name", "subject_name", "teacher_name", "teacher_email", "session"],
    sessions: [...common, "term_statuses"],
    terms: common,
    school: [...common, "current_session", "current_term", "selected_session_id", "selected_term", "grading_scale", "fee_note"],
    admissions: [...common, "class_name", "student_id", "application_number"],
    parentStudents: [...common, "parent_name", "parent_email", "student_name", "class_name"],
  };
  return without(record, excluded[resource] || common);
}

export const schoolService = Object.freeze({
  ...demoService,
  listResource(args) {
    if (!isApiAuth()) return demoService.listResource(args);
    if (["roles", "memberships"].includes(args.resource)) return { items: [], total: 0, has_more: false, next_cursor: null };
    if (!apiResources.has(args.resource)) return demoService.listResource(args);
    return apiList(args.resource, args);
  },
  async countResource(args) {
    if (!isApiAuth() || !apiResources.has(args.resource)) return demoService.countResource(args);
    const page = await apiList(args.resource, { filter: args.filter, limit: 200 });
    return page.total;
  },
  async saveResource({ resource, record }) {
    if (!isApiAuth()) return demoService.saveResource({ resource, record });
    if (["roles", "memberships"].includes(resource)) throw new Error("Role and membership administration is not available from this screen yet.");
    if (!apiResources.has(resource)) return demoService.saveResource({ resource, record });
    if (resource === "attendance") throw new Error("Attendance must be recorded from the class register.");
    if (resource === "admissions") {
      const payload = cleanForApi(resource, record);
      const id = record.id;
      if (id && record.status === "approved") return apiRequest(`/admissions/${id}/approve`, { method: "POST", body: { review_notes: record.review_notes || null } });
      if (id && record.status === "rejected") return apiRequest(`/admissions/${id}/reject`, { method: "POST", body: { review_notes: record.review_notes || null } });
      const result = await apiRequest(id ? `/admissions/${id}` : "/admissions", { method: id ? "PATCH" : "POST", body: payload });
      return unwrap(result)?.item;
    }
    let payload = cleanForApi(resource, record);
    if (resource === "classes" && record.class_teacher_email) {
      const staff = await apiList("staff", { search: record.class_teacher_email, limit: 20 });
      const teacher = staff.items.find((item) => item.email?.toLowerCase() === record.class_teacher_email.toLowerCase());
      if (!teacher) throw new Error("Choose a class teacher who has a staff record in this school.");
      payload.class_teacher_staff_id = teacher.id;
    }
    if (resource === "classSubjects") {
      const sessions = await apiList("sessions", { limit: 50 });
      const session = sessions.items.find((item) => item.status === "active");
      if (!session) throw new Error("Create an active academic session first.");
      payload.academic_session_id = session.id;
      if (record.teacher_email) {
        const staff = await apiList("staff", { search: record.teacher_email, limit: 20 });
        const teacher = staff.items.find((item) => item.email?.toLowerCase() === record.teacher_email.toLowerCase());
        if (!teacher) throw new Error("Choose a teacher who has a staff record in this school.");
        payload.teacher_staff_id = teacher.id;
      } else payload.teacher_staff_id = null;
    }
    if (resource === "sessions") payload = { ...payload, name: record.name, start_date: record.start_date || null, end_date: record.end_date || null, status: record.status || "closed", terms: record.terms || [], current_term: record.current_term || "" };
    const id = record.id;
    const result = await apiRequest(id ? `/resources/${resource}/${id}` : `/resources/${resource}`, { method: id ? "PATCH" : "POST", body: payload });
    return unwrap(result)?.item;
  },
  async deleteResource({ resource, id }) {
    if (!isApiAuth()) return demoService.deleteResource({ resource, id });
    if (["roles", "memberships"].includes(resource)) throw new Error("Role and membership administration is not available from this screen yet.");
    if (!apiResources.has(resource)) return demoService.deleteResource({ resource, id });
    const path = resource === "admissions" ? `/admissions/${id}` : `/resources/${resource}/${id}`;
    return apiRequest(path, { method: "DELETE" });
  },
  async saveAttendance(payload) {
    if (!isApiAuth()) return demoService.saveAttendance(payload);
    const response = await apiRequest("/attendance", { method: "POST", body: { class_id: payload.classId, date: payload.date, records: payload.records.map(({ student_id, status, note }) => ({ student_id, status, ...(note ? { note } : {}) })) } });
    return unwrap(response);
  },
  async convertAdmission({ admissionId, classId, admissionNo }) {
    if (!isApiAuth()) return demoService.convertAdmission({ admissionId, classId, admissionNo });
    const loaded = await apiRequest(`/admissions/${admissionId}`, { csrf: false });
    const admission = unwrap(loaded)?.item;
    if (!admission) throw new Error("Admission not found.");
    if (admission.status === "pending") await apiRequest(`/admissions/${admissionId}/approve`, { method: "POST", body: { review_notes: null } });
    const result = await apiRequest(`/admissions/${admissionId}/convert`, { method: "POST", body: { ...(classId ? { class_id: classId } : {}), ...(admissionNo ? { admission_no: admissionNo } : {}) } });
    return unwrap(result);
  },
  async getAcademicContext() {
    if (!isApiAuth()) return demoService.getAcademicContext();
    return (await authApi.me()).academic_context;
  },
  async setAcademicSessionStatus({ sessionId, status }) {
    if (!isApiAuth()) return demoService.setAcademicSessionStatus({ sessionId, status });
    const sessions = await apiList("sessions", { limit: 100 });
    const session = sessions.items.find((item) => item.id === sessionId);
    if (!session) throw new Error("Academic session not found.");
    return schoolService.saveResource({ resource: "sessions", record: { ...session, status } });
  },
  async setAcademicTermStatus({ sessionId, term, status }) {
    if (!isApiAuth()) return demoService.setAcademicTermStatus({ sessionId, term, status });
    const terms = await apiList("terms", { filter: { academic_session_id: sessionId }, limit: 100 });
    const record = terms.items.find((item) => item.name === term);
    if (!record) throw new Error("Academic term not found.");
    const result = await apiRequest(`/resources/terms/${record.id}`, { method: "PATCH", body: { academic_session_id: sessionId, name: record.name, start_date: record.start_date, end_date: record.end_date, status } });
    return unwrap(result)?.item;
  },
  async studentProfile({ studentId }) {
    if (!isApiAuth()) return demoService.studentProfile({ studentId });
    const [studentResponse, attendanceResponse, parentsResponse] = await Promise.all([
      apiRequest(`/resources/students/${studentId}`, { csrf: false }),
      apiRequest(`/attendance/students/${studentId}/history`, { csrf: false }),
      apiList("parents", { limit: 200 }),
    ]);
    const student = unwrap(studentResponse)?.item;
    if (!student) throw new Error("Student not found.");
    const parent = parentsResponse.items.find((item) => item.email && item.email === student.parent_email);
    const attendance = unwrap(attendanceResponse)?.items || [];
    return { student, attendance, parents: parent ? [parent] : [], links: [], results: [], fees: [], payments: [], timetable: [], academicContext: null };
  },
  async registerSchool(args) {
    if (!isApiAuth()) return demoService.registerSchool(args);
    throw new Error("Use the public school onboarding wizard to register a school.");
  },
  async inviteMember(payload) {
    if (!isApiAuth()) return demoService.inviteMember(payload);
    throw new Error("Staff invitations and account provisioning are not available yet.");
  },
  async saveMembershipRole(payload) {
    if (!isApiAuth()) return demoService.saveMembershipRole(payload);
    throw new Error("Membership role changes are not available from this screen yet.");
  },
  async saveRole(payload) {
    if (!isApiAuth()) return demoService.saveRole(payload);
    throw new Error("Custom role administration is not available from this screen yet.");
  },
  async deleteRole(payload) {
    if (!isApiAuth()) return demoService.deleteRole(payload);
    throw new Error("Custom role administration is not available from this screen yet.");
  },
  async dashboardSummary() {
    if (!isApiAuth()) return demoService.dashboardSummary();
    const today = new Date().toISOString().slice(0, 10);
    const [students, classes, staff, admissions, attendance, demo, me] = await Promise.all([
      apiList("students", { filter: { status: "active" }, limit: 200 }),
      apiList("classes", { filter: { status: "active" }, limit: 200 }),
      apiList("staff", { filter: { status: "active" }, limit: 200 }),
      apiList("admissions", { filter: { status: "pending" }, limit: 20 }),
      apiList("attendance", { filter: { date: today }, limit: 300 }),
      Promise.resolve(demoService.dashboardSummary()),
      authApi.me(),
    ]);
    const attendanceCounts = { present: 0, absent: 0, late: 0, excused: 0 };
    attendance.items.forEach((item) => { if (item.status in attendanceCounts) attendanceCounts[item.status] += 1; });
    const total = attendance.items.length;
    const demoData = demo || {};
    return {
      counts: { students: students.total, classes: classes.total, pendingAdmissions: admissions.total, staff: staff.total, teachers: staff.items.filter((item) => /teacher/i.test(`${item.position || ""} ${item.role_name || ""}`)).length, parents: 0 },
      attendanceToday: { ...attendanceCounts, total, rate: total ? Math.round(((attendanceCounts.present + attendanceCounts.late) / total) * 1000) / 10 : 0 },
      fees: demoData.fees || null,
      pendingList: admissions.items,
      outstandingList: demoData.outstandingList || [],
      announcements: demoData.announcements || [],
      timetable: demoData.timetable || [],
      roleName: me.role?.name || "School member",
      sources: { school: "backend", admissions: "backend", attendance: "backend", people: "backend", fees: "demo", announcements: "demo", timetable: "demo" },
    };
  },
});

export const {
  approveResults, convertAdmission, countResource, dashboardSummary, deleteResource, deleteRole,
  getSession, getAcademicContext, importStudents, inviteMember, listResource, markNotificationsRead,
  previewDemoFile, recordPayment, registerSchool, reportCardData, resetDemoData, saveAnnouncement,
  saveAttendance, saveMembershipRole, saveResource, saveRole, selectAcademicContext,
  setAcademicSessionStatus, setAcademicTermStatus, studentProfile,
} = schoolService;
