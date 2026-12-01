import * as demoService from "@/lib/demo-data";
import { apiRequest, authApi, isApiAuth } from "@/lib/authApi";
import { flattenResultSheets, chooseResultsSource } from "@/lib/resultsAdapter";
import { financePageFromSource, invoiceAsStudentFee, paymentAsLegacy } from "@/lib/financeAdapter";

const apiResources = new Set(["students", "parents", "parentStudents", "staff", "classes", "subjects", "classSubjects", "sessions", "terms", "school", "admissions", "attendance", "results"]);
const financeResources = new Set(["feeStructures", "studentFees", "payments"]);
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
  if (financeResources.has(resource)) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(options.filter || {})) if (value) params.set(key, String(value));
    if (options.search) params.set("search", options.search);
    if (options.limit) params.set("limit", String(options.limit));
    if (options.cursor) params.set("offset", String(options.cursor));
    const path = resource === "feeStructures" ? "structures" : resource === "studentFees" ? "invoices" : "payments";
    const response = await apiRequest(`/finance/${path}${params.size ? `?${params}` : ""}`, { csrf: false });
    const page = unwrap(response) || { items: [], total: 0 };
    const items = resource === "studentFees" ? page.items.map(invoiceAsStudentFee) : resource === "payments" ? page.items.map(paymentAsLegacy) : page.items;
    return { ...page, items };
  }
  if (resource === "results") {
    const filter = options.filter || {};
    const params = new URLSearchParams();
    for (const key of ["class_id", "subject_id", "academic_session_id", "academic_term_id", "status"]) if (filter[key]) params.set(key, String(filter[key]));
    params.set("page", String(options.page || 1));
    params.set("page_size", String(Math.min(options.page_size || options.limit || 100, 100)));
    const response = await apiRequest(`/results/sheets${params.size ? `?${params}` : ""}`, { csrf: false });
    const page = unwrap(response) || { items: [], total: 0, page: 1, page_size: 100, total_pages: 0 };
    const sheets = page.items || [];
    const items = flattenResultSheets(chooseResultsSource(true, sheets, []));
    return { ...page, items, sheets };
  }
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
    if (!isApiAuth()) return financeResources.has(args.resource) ? financePageFromSource({ apiMode: false, livePage: null, demoPage: demoService.listResource(args) }) : demoService.listResource(args);
    if (financeResources.has(args.resource)) return financePageFromSource({ apiMode: true, livePage: apiList(args.resource, args), demoPage: null });
    if (["roles", "memberships"].includes(args.resource)) return { items: [], total: 0, has_more: false, next_cursor: null };
    if (!apiResources.has(args.resource)) return demoService.listResource(args);
    return apiList(args.resource, args);
  },
  async countResource(args) {
    if (!isApiAuth() || (!apiResources.has(args.resource) && !financeResources.has(args.resource))) return demoService.countResource(args);
    const page = await apiList(args.resource, { filter: args.filter, limit: 200 });
    return page.total;
  },
  async saveResource({ resource, record }) {
    if (!isApiAuth()) return demoService.saveResource({ resource, record });
    if (resource === "feeStructures") {
      const sessions = await apiList("sessions", { limit: 200 });
      const session = sessions.items.find((item) => item.name === record.session) || sessions.items.find((item) => item.status === "active");
      const terms = session ? await apiList("terms", { filter: { academic_session_id: session.id }, limit: 100 }) : { items: [] };
      const term = terms.items.find((item) => item.name === record.term) || terms.items.find((item) => item.status === "active");
      const categoriesResponse = await apiRequest("/finance/categories", { csrf: false });
      const categories = unwrap(categoriesResponse)?.items || [];
      const category = categories.find((item) => item.id === record.category_id || item.name === record.category);
      if (!session || !term || !category) throw new Error("Choose an available category and active academic period.");
      const settings = unwrap(await apiRequest("/finance/settings", { csrf: false }));
      if (!settings?.currency) throw new Error("Set the school's finance currency in Fee settings first.");
      const payload = { category_id: category.id, academic_session_id: session.id, academic_term_id: term.id, class_id: record.class_id || null, name: record.name, amount: String(record.amount), currency: settings.currency, status: record.status === "archived" ? "inactive" : record.status || "active" };
      const response = await apiRequest(record.id ? `/finance/structures/${record.id}` : "/finance/structures", { method: record.id ? "PATCH" : "POST", body: payload });
      return unwrap(response)?.item;
    }
    if (resource === "studentFees") throw new Error("Generate invoices from a fee structure using the class billing action.");
    if (["roles", "memberships"].includes(resource)) throw new Error("Role and membership administration is not available from this screen yet.");
    if (resource === "results") throw new Error("Save results through the subject result sheet workflow.");
    if (resource === "school" && Object.hasOwn(record || {}, "grading_scale")) {
      const result = await apiRequest("/results/grading-scale", { method: "PUT", body: { grading_scale: record.grading_scale } });
      return unwrap(result)?.grading_scale;
    }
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
    if (resource === "feeStructures") return apiRequest(`/finance/structures/${id}/deactivate`, { method: "POST", body: {} });
    if (["roles", "memberships"].includes(resource)) throw new Error("Role and membership administration is not available from this screen yet.");
    if (resource === "results") throw new Error("Result rows cannot be deleted outside the audited result sheet workflow.");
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
    const [studentResponse, attendanceResponse, parentsResponse, resultsResponse] = await Promise.all([
      apiRequest(`/resources/students/${studentId}`, { csrf: false }),
      apiRequest(`/attendance/students/${studentId}/history`, { csrf: false }),
      apiList("parents", { limit: 200 }),
      authApi.me(),
    ]);
    const financeResponse = resultsResponse.role?.key === "parent" ? null : await apiRequest(`/finance/students/${studentId}/statement`, { csrf: false });
    const student = unwrap(studentResponse)?.item;
    if (!student) throw new Error("Student not found.");
    const periodId = resultsResponse?.academic_context?.term_id;
    const resultResponse = periodId ? await apiRequest(`/results/report-card?student_id=${encodeURIComponent(studentId)}&academic_term_id=${encodeURIComponent(periodId)}`, { csrf: false }) : null;
    const parent = parentsResponse.items.find((item) => item.email && item.email === student.parent_email);
    const attendance = unwrap(attendanceResponse)?.items || [];
    const report = resultResponse ? unwrap(resultResponse)?.item : null;
    const finance = unwrap(financeResponse) || { invoices: [], payments: [] };
    return { student, attendance, parents: parent ? [parent] : [], links: [], results: report?.subjects || [], fees: (finance.invoices || []).map(invoiceAsStudentFee), payments: (finance.payments || []).map(paymentAsLegacy), timetable: [], academicContext: null };
  },
  async getResultSheets(filters = {}) {
    if (!isApiAuth()) return null;
    const params = new URLSearchParams();
    for (const key of ["class_id", "subject_id", "academic_session_id", "academic_term_id", "status"]) if (filters[key]) params.set(key, String(filters[key]));
    params.set("page", String(filters.page || 1));
    params.set("page_size", String(Math.min(filters.page_size || 100, 100)));
    const result = await apiRequest(`/results/sheets${params.size ? `?${params}` : ""}`, { csrf: false });
    return unwrap(result)?.items || [];
  },
  async saveResultSheet({ classSubjectId, academicTermId, rows }) {
    if (!isApiAuth()) return null;
    const result = await apiRequest("/results/sheets", { method: "PUT", body: { class_subject_id: classSubjectId, academic_term_id: academicTermId, rows } });
    return unwrap(result);
  },
  async submitResultSheet(sheetId) {
    if (!isApiAuth()) return null;
    return apiRequest(`/results/sheets/${encodeURIComponent(sheetId)}/submit`, { method: "POST", body: {} });
  },
  async approveResultSheet(sheetId) {
    if (!isApiAuth()) return null;
    return apiRequest(`/results/sheets/${encodeURIComponent(sheetId)}/approve`, { method: "POST", body: {} });
  },
  async reopenResultSheet(sheetId, reason) {
    if (!isApiAuth()) return null;
    return apiRequest(`/results/sheets/${encodeURIComponent(sheetId)}/reopen`, { method: "POST", body: { reason } });
  },
  async reportCardData({ studentId, academicTermId, classId, session, term }) {
    if (!isApiAuth()) return demoService.reportCardData({ studentId, classId, session, term });
    const result = await apiRequest(`/results/report-card?student_id=${encodeURIComponent(studentId)}&academic_term_id=${encodeURIComponent(academicTermId)}${classId ? `&class_id=${encodeURIComponent(classId)}` : ""}`, { csrf: false });
    return unwrap(result)?.item || null;
  },
  async academicResultsSummary(filters = {}) {
    if (!isApiAuth()) return null;
    const params = new URLSearchParams();
    for (const key of ["class_id", "academic_session_id", "academic_term_id"]) if (filters[key]) params.set(key, String(filters[key]));
    const result = await apiRequest(`/results/summary${params.size ? `?${params}` : ""}`, { csrf: false });
    return unwrap(result);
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
    const [students, classes, staff, admissions, attendance, me] = await Promise.all([
      apiList("students", { filter: { status: "active" }, limit: 200 }),
      apiList("classes", { filter: { status: "active" }, limit: 200 }),
      apiList("staff", { filter: { status: "active" }, limit: 200 }),
      apiList("admissions", { filter: { status: "pending" }, limit: 20 }),
      apiList("attendance", { filter: { date: today }, limit: 300 }),
      authApi.me(),
    ]);
    const finance = me.permissions?.includes("fees.view") ? unwrap(await apiRequest("/finance/reports/summary", { csrf: false })) || {} : null;
    const demoData = demoService.dashboardSummary() || {};
    const attendanceCounts = { present: 0, absent: 0, late: 0, excused: 0 };
    attendance.items.forEach((item) => { if (item.status in attendanceCounts) attendanceCounts[item.status] += 1; });
    const total = attendance.items.length;
    return {
      counts: { students: students.total, classes: classes.total, pendingAdmissions: admissions.total, staff: staff.total, teachers: staff.items.filter((item) => /teacher/i.test(`${item.position || ""} ${item.role_name || ""}`)).length, parents: 0 },
      attendanceToday: { ...attendanceCounts, total, rate: total ? Math.round(((attendanceCounts.present + attendanceCounts.late) / total) * 1000) / 10 : 0 },
      fees: finance ? { billed: Number(finance.total_invoiced || 0), collected: Number(finance.total_collected || 0), outstanding: Number(finance.outstanding || 0), currency: finance.currency } : null,
      pendingList: admissions.items,
      outstandingList: [],
      announcements: demoData.announcements || [],
      timetable: demoData.timetable || [],
      roleName: me.role?.name || "School member",
      sources: { school: "backend", admissions: "backend", attendance: "backend", people: "backend", fees: "backend", announcements: "demo", timetable: "demo" },
    };
  },
  async recordPayment(args) {
    if (!isApiAuth()) return demoService.recordPayment(args);
    const method = ({ Cash: "cash", Transfer: "bank_transfer", "Bank transfer": "bank_transfer", POS: "pos", Cheque: "other", Other: "other" })[args.method] || "cash";
    const response = await apiRequest("/finance/payments", { method: "POST", body: { student_id: args.studentId, amount: String(args.amount), method, payment_date: args.paidOn || new Date().toISOString().slice(0, 10), ...(args.reference ? { payment_reference: args.reference } : {}), ...(args.note ? { notes: args.note } : {}), idempotency_key: args.idempotencyKey || globalThis.crypto.randomUUID() } });
    return paymentAsLegacy(unwrap(response)?.item || {});
  },
  async reversePaymentRecord({ paymentId, reason }) {
    if (!isApiAuth()) throw new Error("Payment reversal is available only for recorded backend payments.");
    return unwrap(await apiRequest(`/finance/payments/${encodeURIComponent(paymentId)}/reverse`, { method: "POST", body: { reason } }))?.item;
  },
  async generateClassInvoices({ classId, feeStructureId, dueDate }) {
    if (!isApiAuth()) return null;
    return unwrap(await apiRequest("/finance/invoices/generate-class", { method: "POST", body: { class_id: classId, fee_structure_id: feeStructureId, due_date: dueDate } }));
  },
  async financeSettings() {
    if (!isApiAuth()) return null;
    return unwrap(await apiRequest("/finance/settings", { csrf: false }));
  },
  async saveFinanceSettings(payload) {
    if (!isApiAuth()) return null;
    return unwrap(await apiRequest("/finance/settings", { method: "PUT", body: payload }));
  },
  async listFinanceCategories() {
    if (!isApiAuth()) return null;
    return unwrap(await apiRequest("/finance/categories", { csrf: false }))?.items || [];
  },
  async financeSummary(filters = {}) {
    if (!isApiAuth()) return null;
    const params = new URLSearchParams();
    for (const key of ["class_id", "academic_session_id", "academic_term_id", "from", "to"]) if (filters[key]) params.set(key, String(filters[key]));
    return unwrap(await apiRequest(`/finance/reports/summary${params.size ? `?${params}` : ""}`, { csrf: false }));
  },
  async createFinanceCategory(name) {
    if (!isApiAuth()) return null;
    return unwrap(await apiRequest("/finance/categories", { method: "POST", body: { name } }))?.item;
  },
  async deactivateFinanceCategory(id) {
    if (!isApiAuth()) return null;
    return apiRequest(`/finance/categories/${id}/deactivate`, { method: "POST", body: {} });
  },
});

export const {
  academicResultsSummary, approveResultSheet, approveResults, convertAdmission, countResource, dashboardSummary, deleteResource, deleteRole,
  getSession, getAcademicContext, importStudents, inviteMember, listResource, markNotificationsRead,
  getResultSheets, previewDemoFile, recordPayment, registerSchool, reportCardData, reopenResultSheet, resetDemoData, saveAnnouncement, saveResultSheet,
  saveAttendance, saveMembershipRole, saveResource, saveRole, selectAcademicContext,
  setAcademicSessionStatus, setAcademicTermStatus, studentProfile, submitResultSheet,
  generateClassInvoices, financeSettings, saveFinanceSettings, listFinanceCategories, createFinanceCategory, deactivateFinanceCategory, financeSummary, reversePaymentRecord,
} = schoolService;
