import { DEFAULT_ROLES, resolveDefaultPermissions } from "./permissions.js";
import { canGrantPermissions, hasPermission } from "./authorization.js";
import { currentDemoUser } from "./demo-auth.js";
import { authApi, isApiAuth } from "./authApi.js";
import { DEFAULT_GRADING_SCALE, gradeFor, totalScore as calculateScoreTotal } from "./grading.js";

// Frontend-only demonstration store. localStorage is editable by the visitor and is not
// a database, access control boundary, payment processor, or production persistence layer.
const STORE_KEY = "schoolpadi-demo-data-v1";
const SCHOOL_ID = "school-greenfield";
const today = new Date().toISOString().slice(0, 10);
const uid = (prefix = "demo") => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`;
const school = {
  id: SCHOOL_ID,
  name: "Greenfield Community School",
  type: "Combined school",
  email: "office@greenfield.edu.ng",
  phone: "+234 803 555 0184",
  address: "14 Unity Crescent, Ikeja",
  state: "Lagos",
  lga: "Ikeja",
  website: "https://greenfield.example.ng",
  motto: "Learning for a brighter tomorrow",
  logo_url: "",
  status: "active",
  current_session: "2025/2026",
  current_term: "Second Term",
  selected_session_id: "session-2025",
  selected_term: "Second Term",
  levels: ["Primary", "Junior Secondary", "Senior Secondary"],
  grading_scale: DEFAULT_GRADING_SCALE.map((band) => ({ ...band })),
  fee_note: "Please pay fees through the school bursary.",
};
const students = [
  ["stu-001", "Amara", "Okafor", "GF/25/001", "Primary 5", "Female", "2014-03-16", "active"],
  ["stu-002", "Chinedu", "Adeyemi", "GF/25/002", "Primary 5", "Male", "2013-11-02", "active"],
  ["stu-003", "Zainab", "Bello", "GF/25/003", "JSS 2", "Female", "2012-07-23", "active"],
  ["stu-004", "Tunde", "Balogun", "GF/25/004", "JSS 2", "Male", "2012-01-14", "active"],
  ["stu-005", "Ifeoma", "Eze", "GF/25/005", "SS 1", "Female", "2010-09-08", "active"],
  ["stu-006", "Musa", "Ibrahim", "GF/25/006", "Primary 3", "Male", "2016-05-30", "active"],
  ["stu-007", "Ngozi", "Nwosu", "GF/25/007", "JSS 1", "Female", "2013-02-19", "active"],
  ["stu-008", "Bola", "Ogunleye", "GF/25/008", "SS 1", "Male", "2010-12-11", "active"],
].map(([id, first_name, last_name, admission_no, class_name, gender, date_of_birth, status], index) => ({
  id, school_id: SCHOOL_ID, first_name, last_name, full_name: `${first_name} ${last_name}`,
  admission_no, class_name, class_id: `class-${class_name.toLowerCase().replaceAll(" ", "-")}`,
  gender, date_of_birth, status, session: school.current_session,
  parent_name: ["Ada Okafor", "Kunle Adeyemi", "Fatima Bello", "Bisi Balogun", "Chika Eze", "Sani Ibrahim", "Uche Nwosu", "Remi Ogunleye"][index],
  parent_email: `parent${index + 1}@example.ng`, parent_phone: `0803 555 01${String(index + 10).slice(-2)}`,
  address: "Ikeja, Lagos", created_date: "2025-09-08",
}));
const classes = [
  ["class-primary-3", "Primary 3", "Primary", "3", "Mrs. Aisha Yusuf", "teacher1@greenfield.edu.ng", 30],
  ["class-primary-5", "Primary 5", "Primary", "5", "Mr. Emeka Nwankwo", "teacher2@greenfield.edu.ng", 32],
  ["class-jss-1", "JSS 1", "Junior Secondary", "1", "Mrs. Kemi Adebayo", "teacher3@greenfield.edu.ng", 28],
  ["class-jss-2", "JSS 2", "Junior Secondary", "2", "Mr. David Mensah", "teacher4@greenfield.edu.ng", 30],
  ["class-ss-1", "SS 1", "Senior Secondary", "1", "Mrs. Grace Obi", "teacher5@greenfield.edu.ng", 26],
].map(([id, name, level, arm, class_teacher_name, class_teacher_email, capacity]) => ({ id, school_id: SCHOOL_ID, name, level, arm, class_teacher_name, class_teacher_email, capacity, session: school.current_session, status: "active" }));
students.forEach((student) => { student.class_id = classes.find((item) => item.name === student.class_name)?.id || ""; });
const subjects = [
  ["sub-english", "English Language", "ENG"], ["sub-maths", "Mathematics", "MTH"],
  ["sub-basic-science", "Basic Science", "BSC"], ["sub-social", "Social Studies", "SST"],
  ["sub-civic", "Civic Education", "CVE"], ["sub-biology", "Biology", "BIO"],
].map(([id, name, code]) => ({ id, school_id: SCHOOL_ID, name, code, status: "active" }));
const classSubjects = classes.flatMap((item, classIndex) => subjects.slice(0, classIndex < 2 ? 4 : 5).map((subject, i) => ({
  id: `cs-${item.id}-${subject.id}`, school_id: SCHOOL_ID, class_id: item.id, class_name: item.name,
  subject_id: subject.id, subject_name: subject.name, teacher_name: ["Mrs. Aisha Yusuf", "Mr. Emeka Nwankwo", "Mrs. Kemi Adebayo", "Mr. David Mensah", "Mrs. Grace Obi"][i % 5], teacher_email: `teacher${(i % 5) + 1}@greenfield.edu.ng`,
})));
const parents = students.slice(0, 5).map((student, i) => ({
  id: `parent-${i + 1}`, school_id: SCHOOL_ID, full_name: student.parent_name,
  email: student.parent_email, phone: student.parent_phone, address: student.address,
  children_count: 1, status: "active",
}));
const parentStudents = students.slice(0, 5).map((student, i) => ({
  id: `link-${i + 1}`, school_id: SCHOOL_ID, parent_id: `parent-${i + 1}`,
  parent_name: student.parent_name, parent_email: student.parent_email,
  student_id: student.id, student_name: student.full_name, class_name: student.class_name,
}));
const staff = [
  ["staff-1", "Aisha Yusuf", "teacher1@greenfield.edu.ng", "Teacher", "Teaching", "0803 555 1001"],
  ["staff-2", "Emeka Nwankwo", "teacher2@greenfield.edu.ng", "Teacher", "Teaching", "0803 555 1002"],
  ["staff-3", "Kemi Adebayo", "teacher3@greenfield.edu.ng", "Teacher", "Teaching", "0803 555 1003"],
  ["staff-4", "Fatima Lawal", "bursar@greenfield.edu.ng", "Accountant / Bursar", "Finance", "0803 555 1004"],
  ["staff-5", "David Mensah", "teacher4@greenfield.edu.ng", "Teacher", "Teaching", "0803 555 1005"],
].map(([id, full_name, email, role_name, department, phone]) => ({ id, school_id: SCHOOL_ID, full_name, email, role_name, department, phone, status: "active", staff_id: id.toUpperCase() }));
const roles = DEFAULT_ROLES.map((role, i) => ({ ...role, id: `role-${role.key}`, school_id: SCHOOL_ID, permissions: resolveDefaultPermissions(role), is_default: true, sort_order: i }));
const memberships = [
  { id: "membership-demo", school_id: SCHOOL_ID, user_email: "demo@schoolpadi.ng", full_name: "School Administrator", role_id: "role-proprietor", role_key: "proprietor", role_name: "School Proprietor", status: "active", permissions: ["*"] },
  ...staff.map((person, i) => ({ id: `membership-${person.id}`, school_id: SCHOOL_ID, user_email: person.email, full_name: person.full_name, role_id: `role-${i === 3 ? "accountant" : "teacher"}`, role_key: i === 3 ? "accountant" : "teacher", role_name: person.role_name, status: "active", permissions: resolveDefaultPermissions(DEFAULT_ROLES.find((r) => r.key === (i === 3 ? "accountant" : "teacher"))) })),
  ...parents.map((person, i) => ({ id: `membership-parent-${i + 1}`, school_id: SCHOOL_ID, user_email: person.email, full_name: person.full_name, role_id: "role-parent", role_key: "parent", role_name: "Parent", status: "active", linkedStudentIds: students.filter((student) => student.parent_email === person.email).map((student) => student.id), permissions: resolveDefaultPermissions(DEFAULT_ROLES.find((r) => r.key === "parent")) })),
];
const admissions = [
  { id: "adm-001", school_id: SCHOOL_ID, applicant_name: "Daniel Chukwu", guardian_name: "Miriam Chukwu", guardian_email: "miriam.chukwu@example.ng", guardian_phone: "0802 000 1001", class_name: "Primary 3", application_date: "2025-10-14", status: "pending" },
  { id: "adm-002", school_id: SCHOOL_ID, applicant_name: "Halima Sadiq", guardian_name: "Bashir Sadiq", guardian_email: "bashir.sadiq@example.ng", guardian_phone: "0802 000 1002", class_name: "JSS 1", application_date: "2025-10-20", status: "pending" },
  { id: "adm-003", school_id: SCHOOL_ID, applicant_name: "Tomiwa Ajayi", guardian_name: "Bola Ajayi", guardian_email: "bola.ajayi@example.ng", guardian_phone: "0802 000 1003", class_name: "Primary 5", application_date: "2025-10-04", status: "approved" },
].map((row) => ({ ...row, created_date: row.application_date }));
const feeStructures = [
  { id: "fee-tuition", school_id: SCHOOL_ID, name: "Tuition", amount: 185000, class_name: "All classes", session: school.current_session, term: school.current_term, status: "active" },
  { id: "fee-development", school_id: SCHOOL_ID, name: "Development levy", amount: 25000, class_name: "All classes", session: school.current_session, term: school.current_term, status: "active" },
  { id: "fee-technology", school_id: SCHOOL_ID, name: "ICT and learning resources", amount: 18000, class_name: "All classes", session: school.current_session, term: school.current_term, status: "active" },
];
const studentFees = students.slice(0, 6).map((student, i) => ({
  id: `student-fee-${student.id}`, school_id: SCHOOL_ID, student_id: student.id,
  student_name: student.full_name, class_id: student.class_id, class_name: student.class_name,
  session: school.current_session, term: school.current_term, amount_due: 228000, amount: 228000,
  amount_paid: [203000, 228000, 150000, 185000, 228000, 120000][i],
  balance: [25000, 0, 78000, 43000, 0, 108000][i], status: i === 1 || i === 4 ? "paid" : "partial", due_date: "2026-01-15",
}));
const payments = [
  { id: "payment-001", school_id: SCHOOL_ID, student_id: "stu-001", student_name: "Amara Okafor", class_name: "Primary 5", amount: 203000, method: "Bank transfer", reference: "GF-TRX-25001", status: "successful", paid_on: "2025-11-10", session: school.current_session, term: school.current_term },
  { id: "payment-002", school_id: SCHOOL_ID, student_id: "stu-002", student_name: "Chinedu Adeyemi", class_name: "Primary 5", amount: 228000, method: "Card", reference: "GF-TRX-25002", status: "successful", paid_on: "2025-11-12", session: school.current_session, term: school.current_term },
  { id: "payment-003", school_id: SCHOOL_ID, student_id: "stu-003", student_name: "Zainab Bello", class_name: "JSS 2", amount: 150000, method: "Cash", reference: "GF-TRX-25003", status: "successful", paid_on: "2025-11-15", session: school.current_session, term: school.current_term },
  { id: "payment-004", school_id: SCHOOL_ID, student_id: "stu-004", student_name: "Tunde Balogun", class_name: "JSS 2", amount: 185000, method: "Bank transfer", reference: "GF-TRX-25004", status: "successful", paid_on: "2025-11-16", session: school.current_session, term: school.current_term },
  { id: "payment-005", school_id: SCHOOL_ID, student_id: "stu-005", student_name: "Ifeoma Eze", class_name: "SS 1", amount: 228000, method: "POS", reference: "GF-TRX-25005", status: "successful", paid_on: "2025-11-17", session: school.current_session, term: school.current_term },
  { id: "payment-006", school_id: SCHOOL_ID, student_id: "stu-006", student_name: "Musa Ibrahim", class_name: "Primary 3", amount: 120000, method: "Bank transfer", reference: "GF-TRX-25006", status: "successful", paid_on: "2025-11-18", session: school.current_session, term: school.current_term },
];
const attendance = students.slice(0, 6).map((student, i) => ({ id: `att-${student.id}`, school_id: SCHOOL_ID, student_id: student.id, student_name: student.full_name, class_id: student.class_id, class_name: student.class_name, date: today, session: school.current_session, term: school.current_term, status: ["present", "present", "late", "present", "absent", "present"][i], note: "" }));
const results = students.slice(0, 6).flatMap((student, i) => subjects.slice(0, 3).map((subject, j) => ({
  id: `result-${student.id}-${subject.id}`, school_id: SCHOOL_ID, student_id: student.id, student_name: student.full_name,
  class_id: student.class_id, class_name: student.class_name, subject_id: subject.id, subject_name: subject.name,
  session: school.current_session, term: school.current_term, ca_score: 20 + ((i + j) % 7), exam_score: 56 + ((i * 3 + j * 5) % 35), total: 20 + ((i + j) % 7) + 56 + ((i * 3 + j * 5) % 35), grade: ["A", "B", "A", "C", "B", "A"][(i + j) % 6], status: "draft",
})));
const timetable = classes.slice(1).flatMap((item, i) => subjects.slice(0, 4).map((subject, j) => ({
  id: `tt-${item.id}-${j}`, school_id: SCHOOL_ID, class_id: item.id, class_name: item.name,
  subject_id: subject.id, subject_name: subject.name, teacher_name: classSubjects.find((link) => link.class_id === item.id && link.subject_id === subject.id)?.teacher_name || "Staff member",
  day: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][(i + j) % 5], start_time: `${8 + j}:00`, end_time: `${9 + j}:00`, room: `Room ${j + 1}`,
})));
const announcements = [
  { id: "ann-001", school_id: SCHOOL_ID, title: "Second term mid-term assessment", body: "Mid-term assessments begin next week. Please check with class teachers for the subject timetable.", audience: "all", published_at: "2025-11-12", status: "published" },
  { id: "ann-002", school_id: SCHOOL_ID, title: "Inter-house sports day", body: "Families are invited to our annual inter-house sports day on Friday.", audience: "parents", published_at: "2025-11-08", status: "published" },
  { id: "ann-003", school_id: SCHOOL_ID, title: "Staff planning meeting", body: "Department leads will meet in the library after classes on Wednesday.", audience: "staff", published_at: "2025-11-16", status: "published" },
];
const notifications = [
  { id: "notification-001", school_id: SCHOOL_ID, title: "Fee payment received", body: "A payment of ₦100,000 was recorded for Amara Okafor.", type: "payment", read: false, created_date: "2025-11-18" },
  { id: "notification-002", school_id: SCHOOL_ID, title: "New admission application", body: "Daniel Chukwu's application is awaiting review.", type: "admission", read: false, created_date: "2025-11-17" },
  { id: "notification-003", school_id: SCHOOL_ID, title: "Results ready for review", body: "JSS 2 Mathematics results are ready to approve.", type: "results", read: true, created_date: "2025-11-15" },
];

const initialData = () => ({
  schools: [school], memberships, roles, students, admissions, classes, subjects, classSubjects,
  staff, parents, parentStudents, attendance, results, feeStructures, studentFees,
  payments, timetable, announcements, notifications,
  sessions: [{ id: "session-2025", school_id: SCHOOL_ID, name: "2025/2026", start_date: "2025-09-08", end_date: "2026-07-24", status: "active", current_term: "Second Term", terms: ["First Term", "Second Term", "Third Term"], term_statuses: { "First Term": "closed", "Second Term": "active", "Third Term": "closed" } }],
  auditLogs: [],
});
let memoryData;
function migrateAcademicData(data) {
  for (const item of data.sessions || []) {
    const owningSchool = data.schools.find((schoolItem) => schoolItem.id === item.school_id);
    if (Number.isFinite(Number(item.terms))) item.terms = ["First Term", "Second Term", "Third Term"].slice(0, Math.max(1, Math.min(3, Number(item.terms))));
    if (!item.current_term && owningSchool?.current_session === item.name) item.current_term = owningSchool.current_term;
  }
  for (const row of data.attendance || []) {
    if (row.session && row.term) continue;
    const owningSchool = data.schools.find((schoolItem) => schoolItem.id === row.school_id);
    row.session ||= owningSchool?.current_session || "";
    row.term ||= owningSchool?.current_term || "";
  }
  return data;
}
function readData() {
  if (memoryData) return memoryData;
  if (typeof window === "undefined") return (memoryData = migrateAcademicData(initialData()));
  try {
    const saved = window.localStorage.getItem(STORE_KEY);
    memoryData = migrateAcademicData(saved ? JSON.parse(saved) : initialData());
  } catch {
    memoryData = migrateAcademicData(initialData());
  }
  return memoryData;
}
function writeData(data) {
  memoryData = data;
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch { /* storage can be disabled or full; the in-memory demo still works */ }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("schoolpadi-demo-data", { detail: { key: STORE_KEY } }));
  return data;
}
function accountMembership(data = readData()) {
  const user = currentDemoUser() || { email: "demo@schoolpadi.ng" };
  const memberships = data.memberships.filter((item) => item.user_email?.toLowerCase() === user.email?.toLowerCase());
  if (memberships.length > 1) throw new Error("This account has conflicting school memberships. Workspace access is blocked until the conflict is resolved.");
  return memberships[0] || null;
}
function accountSchoolId(data = readData()) { return accountMembership(data)?.school_id || null; }
function requireSettingsPermission(data) {
  const membership = accountMembership(data);
  if (!membership || membership.status !== "active" || !hasPermission(membership.permissions, "settings.edit")) throw new Error("You do not have permission to change the academic calendar.");
}
function academicContextFor(data, schoolId) {
  const selectedSchool = data.schools.find((item) => item.id === schoolId);
  if (!selectedSchool) return null;
  const sessions = data.sessions.filter((item) => item.school_id === schoolId);
  const selectedSession = sessions.find((item) => item.id === selectedSchool.selected_session_id)
    || sessions.find((item) => item.name === selectedSchool.current_session && item.status === "active")
    || sessions.find((item) => item.status === "active")
    || sessions[0]
    || null;
  if (!selectedSession) return { sessionId: null, session: "", term: "", sessionStatus: "closed", termStatus: "closed", isActive: false, terms: [] };
  const terms = Array.isArray(selectedSession.terms) ? selectedSession.terms.map((item) => typeof item === "string" ? item : item.name).filter(Boolean) : [];
  const term = terms.includes(selectedSchool.selected_term) && selectedSession.id === selectedSchool.selected_session_id
    ? selectedSchool.selected_term
    : terms.includes(selectedSession.current_term) ? selectedSession.current_term
      : selectedSession.name === selectedSchool.current_session && terms.includes(selectedSchool.current_term) ? selectedSchool.current_term
        : terms[0] || "";
  const sessionStatus = selectedSession.status || "closed";
  const termStatus = selectedSession.term_statuses?.[term]
    || (sessionStatus === "active" && term === (selectedSession.current_term || selectedSchool.current_term) ? "active" : "closed");
  return { sessionId: selectedSession.id, session: selectedSession.name, term, sessionStatus, termStatus, isActive: sessionStatus === "active" && termStatus === "active", terms };
}
function requireOpenAcademicPeriod(data, schoolId, sessionName, termName) {
  const session = data.sessions.find((item) => item.school_id === schoolId && item.name === sessionName);
  if (!session) throw new Error("Choose a configured academic session and term before creating records.");
  if (session.status !== "active") throw new Error("This academic session is closed. Select an active session to create records.");
  if (!Array.isArray(session.terms) || !session.terms.some((item) => (typeof item === "string" ? item : item.name) === termName)) throw new Error("This term is not configured for the selected session.");
  const termStatus = session.term_statuses?.[termName]
    || (termName === (session.current_term || data.schools.find((item) => item.id === schoolId)?.current_term) ? "active" : "closed");
  if (termStatus !== "active") throw new Error("This academic term is closed. Select an active term to create records.");
  return { session, term: termName };
}
export function resetDemoData() {
  memoryData = initialData();
  try {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORE_KEY);
    }
  } catch { /* no-op */ }
  return readData();
}
export const demoStorageKey = STORE_KEY;
export function getDemoData() { return readData(); }
export function previewDemoFile(file) {
  if (!file) return Promise.resolve("");
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return Promise.reject(new Error("Choose a PNG, JPG, WEBP or SVG image."));
  if (file.size > 8 * 1024 * 1024) return Promise.reject(new Error("Choose an image smaller than 8 MB for this local demo."));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new window.Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 640 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.onerror = () => reject(new Error("Could not preview this image."));
      image.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Could not preview this image."));
    reader.readAsDataURL(file);
  });
}

export function getSession() {
  const data = readData();
  const raw = typeof window !== "undefined" ? window.localStorage.getItem("schoolpadi-demo-user") : null;
  const user = raw ? JSON.parse(raw) : { id: "demo-user", email: "demo@schoolpadi.ng", full_name: "School Administrator" };
  const memberships = data.memberships.filter((item) => item.user_email?.toLowerCase() === user.email?.toLowerCase());
  const activeMembership = memberships.length === 1 ? memberships[0] : null;
  return { user, membershipConflict: memberships.length > 1, memberships: memberships.length > 1 ? [] : memberships.map((item) => ({ ...item, school: data.schools.find((entry) => entry.id === item.school_id) || null })), academicContext: activeMembership ? academicContextFor(data, activeMembership.school_id) : null };
}
export function getAcademicContext() {
  const data = readData();
  return academicContextFor(data, accountSchoolId(data));
}

export function selectAcademicContext({ sessionId, term }) {
  const data = readData();
  const schoolId = accountSchoolId(data);
  if (!schoolId) throw new Error("An active school workspace is required.");
  const session = data.sessions.find((item) => item.id === sessionId && item.school_id === schoolId);
  if (!session) throw new Error("Choose an academic session configured for this school.");
  const terms = Array.isArray(session.terms) ? session.terms.map((item) => typeof item === "string" ? item : item.name) : [];
  if (!terms.includes(term)) throw new Error("Choose a term configured for this session.");
  const selectedSchool = data.schools.find((item) => item.id === schoolId);
  selectedSchool.selected_session_id = session.id;
  selectedSchool.selected_term = term;
  writeData(data);
  return academicContextFor(data, schoolId);
}
export function setAcademicSessionStatus({ sessionId, status }) {
  if (!["active", "closed"].includes(status)) throw new Error("Choose active or closed status.");
  const data = readData(); const schoolId = accountSchoolId(data);
  requireSettingsPermission(data);
  const session = data.sessions.find((item) => item.id === sessionId && item.school_id === schoolId);
  if (!session) throw new Error("Academic session not found in this school.");
  data.sessions = data.sessions.map((item) => item.school_id === schoolId
    ? { ...item, status: item.id === sessionId ? status : status === "active" ? "closed" : item.status }
    : item);
  if (status === "active") {
    const owningSchool = data.schools.find((item) => item.id === schoolId);
    const terms = Array.isArray(session.terms) ? session.terms.map((item) => typeof item === "string" ? item : item.name) : [];
    const selectedTerm = session.current_term || terms[0] || "";
    owningSchool.current_session = session.name;
    owningSchool.current_term = selectedTerm;
    owningSchool.selected_session_id = session.id;
    owningSchool.selected_term = selectedTerm;
  }
  writeData(data);
  return data.sessions.find((item) => item.id === sessionId && item.school_id === schoolId);
}
export function setAcademicTermStatus({ sessionId, term, status }) {
  if (!["active", "closed"].includes(status)) throw new Error("Choose active or closed status.");
  const data = readData(); const schoolId = accountSchoolId(data);
  requireSettingsPermission(data);
  const session = data.sessions.find((item) => item.id === sessionId && item.school_id === schoolId);
  const terms = Array.isArray(session?.terms) ? session.terms.map((item) => typeof item === "string" ? item : item.name) : [];
  if (!session || !terms.includes(term)) throw new Error("Academic term not found in this school.");
  session.term_statuses = { ...(session.term_statuses || {}), ...Object.fromEntries(terms.map((name) => [name, status === "active" ? name === term ? "active" : "closed" : name === term ? "closed" : session.term_statuses?.[name] || "closed"])) };
  if (status === "active") session.current_term = term;
  if (status === "active" && session.status === "active") {
    const owningSchool = data.schools.find((item) => item.id === schoolId);
    owningSchool.current_session = session.name;
    owningSchool.current_term = term;
    owningSchool.selected_session_id = session.id;
    owningSchool.selected_term = term;
  }
  writeData(data);
  return session;
}

const RESOURCE_KEYS = {
  students: "students", admissions: "admissions", classes: "classes", subjects: "subjects",
  classSubjects: "classSubjects", staff: "staff", parents: "parents", parentStudents: "parentStudents",
  attendance: "attendance", results: "results", feeStructures: "feeStructures", studentFees: "studentFees",
  payments: "payments", timetable: "timetable", announcements: "announcements", notifications: "notifications",
  sessions: "sessions", school: "schools", roles: "roles", memberships: "memberships", auditLogs: "auditLogs",
};
const SEARCH_FIELDS = {
  students: ["first_name", "last_name", "full_name", "admission_no"], admissions: ["applicant_name", "guardian_name"],
  classes: ["name"], subjects: ["name", "code"], classSubjects: ["subject_name", "class_name"],
  staff: ["full_name", "email", "staff_id"], parents: ["full_name", "email", "phone"],
  parentStudents: ["student_name", "parent_name"], payments: ["student_name", "reference"],
  announcements: ["title", "body"], memberships: ["full_name", "user_email"],
};
export function listResource({ resource, filter = {}, search = "", sort = "", limit = 50, cursor }) {
  const key = RESOURCE_KEYS[resource];
  if (!key) throw new Error(`Unknown demo resource: ${resource}`);
  const data = readData();
  const workspaceId = accountSchoolId(data);
  const filters = { ...(filter || {}) };
  delete filters.school_id; delete filters.schoolId;
  if (workspaceId) filters[resource === "school" ? "id" : "school_id"] = workspaceId;
  let rows = workspaceId ? data[key] : [];
  const periodResources = new Set(["attendance", "results", "feeStructures", "studentFees", "payments"]);
  if (periodResources.has(resource)) {
    const period = academicContextFor(data, workspaceId);
    if (!period?.session || !period?.term) rows = [];
    else {
      filters.session = period.session;
      filters.term = period.term;
    }
  }
  const viewer = currentDemoUser();
  const membership = viewer && accountMembership(data);
  if (membership?.role_key === "parent") {
    const linked = new Set(membership.linkedStudentIds || data.parentStudents.filter((item) => item.parent_email === viewer.email).map((item) => item.student_id));
    const childScoped = new Set(["students", "attendance", "results", "studentFees", "payments"]);
    if (childScoped.has(resource)) rows = rows.filter((row) => linked.has(row.student_id || row.id));
    if (["timetable", "classes"].includes(resource)) {
      const classIds = new Set(data.students.filter((student) => linked.has(student.id)).map((student) => student.class_id));
      rows = rows.filter((row) => classIds.has(row.id || row.class_id));
    }
    if (resource === "parentStudents") rows = rows.filter((row) => row.parent_email === viewer.email);
  }
  if (membership?.role_key === "teacher") {
    const classIds = new Set([
      ...data.classSubjects.filter((row) => row.teacher_email === viewer.email).map((row) => row.class_id),
      ...data.classes.filter((row) => row.class_teacher_email === viewer.email).map((row) => row.id),
    ]);
    if (resource === "classes") rows = rows.filter((row) => classIds.has(row.id));
    if (resource === "classSubjects") rows = rows.filter((row) => row.teacher_email === viewer.email);
    if (["students", "attendance", "results", "timetable"].includes(resource)) rows = rows.filter((row) => classIds.has(row.class_id));
  }
  rows = rows.filter((row) => Object.entries(filters).every(([name, value]) => {
    if (value === undefined || value === null || value === "") return true;
    if (typeof value === "object" && value.$in) return value.$in.includes(row[name]);
    return row[name] === value;
  }));
  const needle = String(search || "").trim().toLowerCase();
  if (needle) rows = rows.filter((row) => (SEARCH_FIELDS[resource] || Object.keys(row)).some((name) => String(row[name] ?? "").toLowerCase().includes(needle)));
  if (sort) {
    const desc = sort.startsWith("-"); const field = desc ? sort.slice(1) : sort;
    rows = [...rows].sort((a, b) => String(a[field] ?? "").localeCompare(String(b[field] ?? "")) * (desc ? -1 : 1));
  }
  const offset = cursor ? Number(cursor) || 0 : 0;
  const page = rows.slice(offset, offset + (Number(limit) || 50));
  return { items: page, has_more: offset + page.length < rows.length, next_cursor: offset + page.length < rows.length ? String(offset + page.length) : null, total: rows.length };
}
export function countResource({ resource, filter = {} }) { return listResource({ resource, filter, limit: 10000 }).total; }
export function saveResource({ resource, record }) {
  const key = RESOURCE_KEYS[resource]; if (!key) throw new Error(`Unknown demo resource: ${resource}`);
  const data = readData(); const list = data[key]; const workspaceId = accountSchoolId(data);
  if (resource === "sessions" || resource === "school") requireSettingsPermission(data);
  if (resource !== "school" && !workspaceId) throw new Error("Register a school before modifying school workspace data.");
  if (resource === "school" && (!workspaceId || (record.id && record.id !== workspaceId))) throw new Error("School registration is one-time; updates must use the account's existing school.");
  const id = record.id || (resource === "school" ? workspaceId || uid("school") : uid(resource));
  const scopedRecord = resource === "school" ? record : { ...record, school_id: workspaceId };
  const existing = list.findIndex((row) => row.id === id);
  if (existing >= 0 && resource !== "school" && list[existing].school_id !== workspaceId) throw new Error("Record is outside this school workspace.");
  const next = { ...(existing >= 0 ? list[existing] : {}), ...scopedRecord, id, ...(resource === "school" ? {} : { school_id: workspaceId }), updated_date: today };
  if (resource === "sessions") {
    const duplicate = list.find((row, index) => index !== existing && row.school_id === workspaceId && row.name?.trim().toLowerCase() === String(next.name || "").trim().toLowerCase());
    if (duplicate) throw new Error("An academic session with this name already exists.");
  }
  if (["attendance", "results", "feeStructures", "studentFees", "payments"].includes(resource)) {
    const period = academicContextFor(data, workspaceId);
    next.session ||= period?.session || "";
    next.term ||= period?.term || "";
    if (next.session !== period?.session || next.term !== period?.term) throw new Error("Select this academic period before creating or updating its records.");
    requireOpenAcademicPeriod(data, workspaceId, next.session, next.term);
  }
  if (resource === "students" && (record.first_name !== undefined || record.last_name !== undefined)) next.full_name = [next.first_name, next.last_name].filter(Boolean).join(" ");
  if (resource === "results" && (record.ca_score !== undefined || record.exam_score !== undefined)) {
    const ca = next.ca_score === null || next.ca_score === undefined ? null : Number(next.ca_score);
    const exam = next.exam_score === null || next.exam_score === undefined ? null : Number(next.exam_score);
    if (ca !== null && (!Number.isFinite(ca) || ca < 0 || ca > 40 || Math.abs(ca * 100 - Math.round(ca * 100)) >= 1e-8)) throw new Error("CA score must be between 0 and 40 with at most two decimal places.");
    if (exam !== null && (!Number.isFinite(exam) || exam < 0 || exam > 60 || Math.abs(exam * 100 - Math.round(exam * 100)) >= 1e-8)) throw new Error("Exam score must be between 0 and 60 with at most two decimal places.");
    next.ca_score = ca;
    next.exam_score = exam;
    if (ca !== null && exam !== null) {
      next.total = calculateScoreTotal(ca, exam);
      const gradingScale = data.schools.find((row) => row.id === workspaceId)?.grading_scale || DEFAULT_GRADING_SCALE;
      const band = gradeFor(next.total, gradingScale);
      next.grade = band.grade;
      next.remark = band.remark;
    } else {
      next.total = null;
      next.grade = null;
      next.remark = null;
    }
  }
  data[key] = existing >= 0 ? list.map((row, index) => index === existing ? next : row) : [next, ...list];
  if (resource === "sessions" && next.status === "active") {
    data.sessions = data.sessions.map((row) => row.school_id === workspaceId && row.id !== id && row.status === "active" ? { ...row, status: "closed" } : row);
    const owningSchool = data.schools.find((row) => row.id === workspaceId);
    const terms = Array.isArray(next.terms) ? next.terms.map((item) => typeof item === "string" ? item : item.name) : [];
    const selectedTerm = next.current_term || terms[0] || "";
    owningSchool.current_session = next.name;
    owningSchool.current_term = selectedTerm;
    owningSchool.selected_session_id = id;
    owningSchool.selected_term = selectedTerm;
  }
  if (resource === "students") {
    data.studentFees = data.studentFees.map((fee) => fee.student_id === id && fee.school_id === workspaceId ? { ...fee, class_id: next.class_id, class_name: next.class_name, student_name: next.full_name } : fee);
    data.parentStudents = data.parentStudents.filter((link) => link.school_id !== workspaceId || link.student_id !== id || link.parent_email === next.parent_email);
    let parent = data.parents.find((item) => item.email === next.parent_email && item.school_id === next.school_id);
    if (!parent && next.parent_email) {
      parent = { id: uid("parent"), school_id: next.school_id, full_name: next.parent_name || "Parent / guardian", email: next.parent_email, phone: next.parent_phone || "", address: next.address || "", status: "active" };
      data.parents.unshift(parent);
    }
    if (parent && next.parent_email) {
      const link = { id: `link-${parent.id}-${id}`, school_id: next.school_id, parent_id: parent.id, parent_name: parent.full_name, parent_email: parent.email, student_id: id, student_name: next.full_name, class_name: next.class_name };
      const linkIndex = data.parentStudents.findIndex((item) => item.student_id === id && item.parent_id === parent.id);
      if (linkIndex >= 0) data.parentStudents[linkIndex] = link; else data.parentStudents.push(link);
    }
  }
  if (resource === "classes") {
    const previousName = existing >= 0 ? list[existing].name : null;
    if (previousName && previousName !== next.name) {
      for (const related of ["students", "studentFees", "classSubjects", "timetable", "attendance", "results"]) data[related] = data[related].map((row) => row.school_id === workspaceId && row.class_id === id ? { ...row, class_name: next.name } : row);
    }
  }
  if (resource === "subjects") {
    for (const related of ["classSubjects", "timetable", "results"]) data[related] = data[related].map((row) => row.school_id === workspaceId && row.subject_id === id ? { ...row, subject_name: next.name } : row);
  }
  if (resource === "parents") {
    const previous = existing >= 0 ? list[existing] : null;
    data.students = data.students.map((student) => student.school_id === workspaceId && student.parent_email && (student.parent_email === previous?.email || student.parent_email === next.email) ? { ...student, parent_email: next.email, parent_name: next.full_name, parent_phone: next.phone || student.parent_phone } : student);
    data.parentStudents = data.parentStudents.map((link) => link.school_id === workspaceId && link.parent_id === id ? { ...link, parent_name: next.full_name, parent_email: next.email } : link);
  }
  writeData(data); return next;
}
export function deleteResource({ resource, id }) {
  const key = RESOURCE_KEYS[resource]; if (!key) throw new Error(`Unknown demo resource: ${resource}`);
  const data = readData(); const schoolId = accountSchoolId(data);
  if (!schoolId) throw new Error("An active school workspace is required.");
  if (!data[key].some((row) => row.id === id && row.school_id === schoolId)) throw new Error("Record is outside this school workspace or does not exist.");
  data[key] = data[key].filter((row) => row.id !== id || row.school_id !== schoolId);
  if (resource === "students") {
    for (const related of ["attendance", "results", "studentFees", "payments", "parentStudents"]) data[related] = data[related].filter((row) => row.school_id !== schoolId || row.student_id !== id);
  }
  if (resource === "parents") data.parentStudents = data.parentStudents.filter((row) => row.school_id !== schoolId || row.parent_id !== id);
  if (resource === "classes") {
    for (const related of ["students", "studentFees", "classSubjects", "timetable", "attendance", "results"]) data[related] = data[related].map((row) => row.school_id === schoolId && row.class_id === id ? { ...row, class_id: "", class_name: "Unassigned" } : row);
  }
  if (resource === "subjects") {
    for (const related of ["classSubjects", "timetable", "results"]) data[related] = data[related].filter((row) => row.school_id !== schoolId || row.subject_id !== id);
  }
  writeData(data); return { success: true };
}
export function registerSchool({ school: fields, academic = {} }) {
  if (isApiAuth()) return authApi.school({ school: fields, academic });
  const data = readData(); const activeUser = currentDemoUser(); const ownerEmail = activeUser?.email || "demo@schoolpadi.ng";
  if (data.memberships.some((item) => item.user_email?.toLowerCase() === ownerEmail.toLowerCase())) throw new Error("This account already belongs to a school. Each account can register or join one school.");
  const schoolId = uid("school");
  const next = { ...fields, ...academic, id: schoolId, status: "active", current_session: academic.session || fields.current_session || "2025/2026", current_term: academic.term || fields.current_term || "First Term" };
  const schoolRoles = DEFAULT_ROLES.map((role, index) => ({ ...role, id: `${schoolId}-role-${role.key}`, school_id: schoolId, permissions: resolveDefaultPermissions(role), is_default: true, sort_order: index }));
  const proprietor = schoolRoles.find((role) => role.key === "proprietor");
  data.schools = [...data.schools, next];
  data.roles = [...data.roles, ...schoolRoles];
  data.memberships = [...data.memberships, { id: uid("membership"), school_id: schoolId, user_email: ownerEmail, full_name: activeUser?.full_name || "School Proprietor", role_id: proprietor.id, role_key: proprietor.key, role_name: proprietor.name, status: "active", permissions: proprietor.permissions }];
  data.sessions = [...data.sessions, { id: uid("session"), school_id: schoolId, name: next.current_session, status: "active", terms: academic.terms || ["First Term", "Second Term", "Third Term"] }];
  writeData(data); return { school: next };
}
export function inviteMember(payload) {
  if (isApiAuth()) return authApi.request("/invitations", { method: "POST", body: { email: payload.email, fullName: payload.fullName, kind: payload.kind === "parent" ? "parent" : "staff", roleId: payload.roleId, expiresInHours: 72 } });
  const data = readData(); const actor = accountMembership(data); const schoolId = actor?.school_id;
  if (!actor || actor.status !== "active") throw new Error("An active school membership is required to invite members.");
  const kind = payload.kind === "parent" ? "parent" : "staff";
  const createPermission = kind === "parent" ? "parents.create" : "staff.create";
  if (!hasPermission(actor.permissions, createPermission)) throw new Error("You do not have permission to create this invitation.");
  const email = String(payload.email || "").trim().toLowerCase();
  if (!email) throw new Error("Enter an email address.");
  if (data.memberships.some((item) => item.user_email?.toLowerCase() === email) || data.memberships.some((item) => item.user_email?.toLowerCase() === email && item.status === "invited")) throw new Error("This email already belongs to or has an invitation for a school account.");
  const role = data.roles.find((item) => item.school_id === schoolId && (item.id === payload.roleId || item.key === payload.roleKey || item.key === (kind === "parent" ? "parent" : "teacher")));
  if (!role) throw new Error("Choose a role in this school.");
  if (role.key === "proprietor") throw new Error("Proprietor access is assigned only during school registration.");
  if (!canGrantPermissions(actor.permissions, role.permissions)) throw new Error("You cannot assign a role with permissions you do not hold.");
  const fullName = String(payload.fullName || "Invited member").trim();
  const member = { id: uid("membership"), school_id: schoolId, user_email: email, full_name: fullName, role_id: role.id, role_key: role.key, role_name: role.name, status: "invited", permissions: role.permissions };
  data.memberships.unshift(member);
  const listName = kind === "parent" ? "parents" : "staff";
  data[listName].unshift({ id: uid(kind), school_id: schoolId, full_name: fullName, email, phone: payload.phone || "", ...(kind === "staff" ? { role_name: role.name } : {}), status: "invited" });
  data.notifications.unshift({ id: uid("notification"), school_id: schoolId, title: "Demo invitation created", body: `${fullName} (${email}) has a pending invitation.`, type: "invitation", read: false, created_date: today });
  writeData(data);
  return member;
}
export function saveMembershipRole({ membershipId, roleId, status }) {
  const schoolId = accountSchoolId(); const actor = accountMembership();
  const member = readData().memberships.find((item) => item.id === membershipId && item.school_id === schoolId); if (!member) throw new Error("Membership not found");
  const role = readData().roles.find((item) => item.id === roleId && item.school_id === schoolId);
  if (role && !canGrantPermissions(actor?.permissions, role.permissions)) throw new Error("You cannot assign a role with permissions you do not hold.");
  return saveResource({ resource: "memberships", record: { ...member, ...(role ? { role_id: role.id, role_key: role.key, role_name: role.name, permissions: role.permissions } : {}), ...(status ? { status } : {}) } });
}
export function saveRole({ role }) { return saveResource({ resource: "roles", record: role }); }
export function deleteRole({ roleId, replacementRoleId }) {
  const data = readData(); const schoolId = accountSchoolId(data); if (!schoolId) throw new Error("An active school workspace is required.");
  const targetRole = data.roles.find((item) => item.id === roleId && item.school_id === schoolId); if (!targetRole) throw new Error("Role not found in this school.");
  if (targetRole.key === "proprietor") throw new Error("The proprietor role cannot be deleted.");
  const replacement = replacementRoleId && data.roles.find((item) => item.id === replacementRoleId && item.school_id === schoolId);
  if (replacementRoleId && !replacement) throw new Error("Replacement role must belong to this school.");
  if (replacementRoleId) data.memberships = data.memberships.map((member) => member.school_id === schoolId && member.role_id === roleId ? { ...member, role_id: replacementRoleId } : member);
  data.roles = data.roles.filter((item) => item.id !== roleId || item.school_id !== schoolId); writeData(data); return { success: true };
}
export function studentProfile({ studentId }) {
  const data = readData(); const schoolId = accountSchoolId(data); const student = data.students.find((item) => item.id === studentId && item.school_id === schoolId);
  if (!student) throw new Error("Student not found");
  const period = academicContextFor(data, schoolId);
  const parent = data.parents.find((item) => item.email === student.parent_email) || null;
  const inPeriod = (item) => item.school_id === schoolId && item.session === period?.session && item.term === period?.term;
  return { student, academicContext: period, attendance: period?.session && period?.term ? data.attendance.filter((item) => item.student_id === studentId && inPeriod(item)) : [], results: period?.session && period?.term ? data.results.filter((item) => item.student_id === studentId && inPeriod(item)) : [], fees: period?.session && period?.term ? data.studentFees.filter((item) => item.student_id === studentId && inPeriod(item)) : [], payments: period?.session && period?.term ? data.payments.filter((item) => item.student_id === studentId && inPeriod(item)) : [], timetable: data.timetable.filter((item) => item.class_id === student.class_id), parent, parents: parent ? [parent] : [], links: data.parentStudents.filter((item) => item.student_id === studentId) };
}
export function dashboardSummary() {
  const d = readData(); const schoolId = accountSchoolId(d);
  const academic = academicContextFor(d, schoolId);
  const inSchool = (name) => d[name].filter((row) => row.school_id === schoolId);
  const session = getSession();
  const member = session.memberships.find((item) => !schoolId || item.school_id === schoolId);
  const roleKey = member?.role_key;
  const has = (permission) => member?.permissions?.includes("*") || member?.permissions?.includes(permission);
  const linked = new Set(member?.linkedStudentIds || d.parentStudents.filter((row) => row.parent_email === session.user.email).map((row) => row.student_id));
  const teacherClasses = new Set([
    ...d.classSubjects.filter((row) => row.teacher_email === session.user.email).map((row) => row.class_id),
    ...d.classes.filter((row) => row.class_teacher_email === session.user.email).map((row) => row.id),
  ]);
  const childClasses = new Set(d.students.filter((row) => linked.has(row.id)).map((row) => row.class_id));
  const canSeeStudent = (row) => roleKey === "parent" ? linked.has(row.id || row.student_id) : roleKey === "teacher" ? teacherClasses.has(row.class_id) : true;
  const students = inSchool("students").filter((row) => (!academic?.session || row.session === academic.session) && canSeeStudent(row));
  const attendanceRows = inSchool("attendance").filter((row) => row.session === academic?.session && row.term === academic?.term && canSeeStudent(row));
  const todayAttendance = attendanceRows.filter((row) => row.date === today);
  const attendanceCounts = { present: 0, late: 0, absent: 0, excused: 0, total: todayAttendance.length };
  todayAttendance.forEach((row) => { attendanceCounts[row.status] = (attendanceCounts[row.status] || 0) + 1; });
  attendanceCounts.rate = attendanceCounts.total ? Math.round(((attendanceCounts.present + attendanceCounts.late) / attendanceCounts.total) * 100) : 0;
  const schoolFees = has("fees.view") ? inSchool("studentFees").filter((row) => row.session === academic?.session && row.term === academic?.term && canSeeStudent(row)) : [];
  const fees = { expected: schoolFees.reduce((sum, row) => sum + Number(row.amount_due || 0), 0), collected: schoolFees.reduce((sum, row) => sum + Number(row.amount_paid || 0), 0) };
  fees.rate = fees.expected ? Math.round((fees.collected / fees.expected) * 100) : 0;
  const people = has("staff.view") ? inSchool("staff") : [];
  const classes = has("classes.view") ? inSchool("classes").filter((row) => (!academic?.session || row.session === academic.session) && (roleKey !== "teacher" || teacherClasses.has(row.id))) : [];
  const admissions = has("admissions.view") ? inSchool("admissions").filter((row) => row.status === "pending").slice(0, 5) : [];
  const selectedSchool = d.schools.find((row) => row.id === schoolId) || d.schools[0];
  const timetable = has("timetable.view") ? inSchool("timetable").filter((row) => row.day === new Date().toLocaleDateString("en-US", { weekday: "long" }) && (roleKey !== "teacher" || teacherClasses.has(row.class_id)) && (roleKey !== "parent" || childClasses.has(row.class_id))).slice(0, 6) : [];
  return { counts: { students: students.filter((row) => row.status === "active").length, classes: classes.filter((row) => row.status === "active").length, pendingAdmissions: admissions.length, staff: people.length, teachers: people.filter((row) => /teacher/i.test(row.role_name || "")).length, parents: has("parents.view") ? inSchool("parents").length : 0 }, attendanceToday: attendanceCounts, fees, pendingList: admissions, outstandingList: schoolFees.filter((row) => Number(row.balance) > 0).slice(0, 5), announcements: has("announcements.view") ? inSchool("announcements").slice(0, 4) : [], timetable, school: selectedSchool, academicContext: academic, roleName: member?.role_name || "Member" };
}
export function recordPayment(payload) {
  if (!(Number(payload.amount) > 0)) throw new Error("Enter a payment amount greater than zero.");
  const schoolId = accountSchoolId(); if (!schoolId) throw new Error("An active school workspace is required.");
  const data = readData();
  const period = academicContextFor(data, schoolId);
  requireOpenAcademicPeriod(data, schoolId, period?.session, period?.term);
  const student = data.students.find((row) => row.id === payload.studentId && row.school_id === schoolId);
  if (!student) throw new Error("Student not found");
  const isFailure = payload.simulateFailure === true || payload.reference === "DECLINE";
  const payment = saveResource({ resource: "payments", record: { student_id: student.id, student_name: student.full_name, class_name: student.class_name, amount: payload.amount, method: payload.method || "Bank transfer", reference: payload.reference || `DEMO-${Date.now()}`, status: isFailure ? "failed" : "successful", paid_on: payload.paidOn || today, session: period.session, term: period.term, note: payload.note || "" } });
  if (!isFailure) {
    const fee = readData().studentFees.find((row) => row.student_id === student.id && row.school_id === schoolId && row.session === period.session && row.term === period.term);
    if (fee) saveResource({ resource: "studentFees", record: { ...fee, amount_paid: Number(fee.amount_paid || 0) + Number(payload.amount), balance: Math.max(0, Number(fee.balance || 0) - Number(payload.amount)), status: Number(fee.balance || 0) <= Number(payload.amount) ? "paid" : "partial" } });
  }
  addNotification(isFailure ? "Demo payment declined" : "Demo payment recorded", `${student.full_name}: ₦${Number(payload.amount).toLocaleString("en-NG")}.`, schoolId);
  return payment;
}
export function saveAttendance(payload) {
  const d = readData(); const schoolId = accountSchoolId(d); if (!schoolId) throw new Error("An active school workspace is required.");
  const period = academicContextFor(d, schoolId);
  requireOpenAcademicPeriod(d, schoolId, period?.session, period?.term);
  payload.records.forEach((entry) => {
    const previous = d.attendance.find((row) => row.student_id === entry.student_id && row.school_id === schoolId && row.date === payload.date && row.session === period.session && row.term === period.term);
    if (!d.students.some((student) => student.id === entry.student_id && student.school_id === schoolId)) throw new Error("Student is outside this school workspace.");
    saveResource({ resource: "attendance", record: { ...entry, ...(previous ? { id: previous.id } : {}), class_id: payload.classId, class_name: payload.className || "", date: payload.date, session: period.session, term: period.term } });
  });
  return { success: true, count: payload.records.length };
}
export function approveResults({ classId, session, term }) {
  const schoolId = accountSchoolId(); if (!schoolId) throw new Error("An active school workspace is required.");
  const period = academicContextFor(readData(), schoolId);
  if (session && session !== period.session || term && term !== period.term) throw new Error("Select the academic period before approving results.");
  requireOpenAcademicPeriod(readData(), schoolId, period.session, period.term);
  const data = readData(); let count = 0;
  data.results = data.results.map((row) => {
    if (row.school_id === schoolId && row.session === period.session && row.term === period.term && (!classId || row.class_id === classId)) { count++; return { ...row, status: "approved" }; }
    return row;
  }); writeData(data); return { success: true, count };
}
export function saveAnnouncement(payload) {
  const { schoolId: _ignoredSchoolId, school_id: _ignoredSchool_id, ...fields } = payload;
  const schoolId = accountSchoolId();
  const result = saveResource({ resource: "announcements", record: { ...fields, status: "published", published_at: today } });
  addNotification("New announcement", payload.title, schoolId); return result;
}
export function markNotificationsRead({ ids }) {
  const selected = ids ? new Set(ids) : null; const d = readData();
  d.notifications = d.notifications.map((item) => !selected || selected.has(item.id) ? { ...item, read: true } : item);
  writeData(d); return { success: true };
}
export function convertAdmission({ admissionId, classId, className, admissionNo }) {
  const schoolId = accountSchoolId(); if (!schoolId) throw new Error("An active school workspace is required.");
  const admission = readData().admissions.find((row) => row.id === admissionId && row.school_id === schoolId); if (!admission) throw new Error("Admission not found");
  const student = saveResource({ resource: "students", record: { first_name: admission.applicant_name.split(" ")[0], last_name: admission.applicant_name.split(" ").slice(1).join(" "), full_name: admission.applicant_name, admission_no: admissionNo || `GF/${Date.now().toString().slice(-6)}`, class_id: classId || "", class_name: className || admission.class_name, status: "active", parent_name: admission.guardian_name, parent_email: admission.guardian_email, parent_phone: admission.guardian_phone, session: school.current_session } });
  if (admission.guardian_email) saveResource({ resource: "parents", record: { ...readData().parents.find((row) => row.email === admission.guardian_email && row.school_id === schoolId), full_name: admission.guardian_name || "Parent / guardian", email: admission.guardian_email, phone: admission.guardian_phone || "", status: "active" } });
  const parent = readData().parents.find((row) => row.email === admission.guardian_email && row.school_id === schoolId);
  if (parent) saveResource({ resource: "parentStudents", record: { id: `link-${parent.id}-${student.id}`, parent_id: parent.id, parent_name: parent.full_name, parent_email: parent.email, student_id: student.id, student_name: student.full_name, class_name: student.class_name } });
  saveResource({ resource: "admissions", record: { ...admission, status: "converted", student_id: student.id } });
  addNotification("Admission converted", `${student.full_name} is now in the student register.`, schoolId); return student;
}
export function importStudents({ schoolId, rows }) { return rows.map((row) => saveResource({ schoolId, resource: "students", record: { ...row, full_name: row.full_name || `${row.first_name || ""} ${row.last_name || ""}`.trim(), status: row.status || "active" } })); }
export function reportCardData({ studentId, classId, session, term }) {
  const d = readData(); const schoolId = accountSchoolId(d); const period = academicContextFor(d, schoolId); session ||= period?.session; term ||= period?.term;
  const student = d.students.find((row) => row.id === studentId && row.school_id === schoolId && (!classId || row.class_id === classId));
  if (!student) return { student: null, results: [] };
  const gradingScale = d.schools.find((row) => row.id === schoolId)?.grading_scale || DEFAULT_GRADING_SCALE;
  const cardResults = d.results.filter((row) => row.school_id === schoolId && row.student_id === studentId && (!session || row.session === session) && (!term || row.term === term)).map((row) => {
    const complete = row.ca_score !== null && row.ca_score !== undefined && row.exam_score !== null && row.exam_score !== undefined;
    const total = complete ? calculateScoreTotal(row.ca_score, row.exam_score) : null;
    const grade = total === null ? null : gradeFor(total, gradingScale);
    return { ...row, total, grade: grade?.grade || "—", remark: grade?.remark || "" };
  });
  const classMembers = d.students.filter((row) => row.school_id === schoolId && row.class_id === student.class_id);
  const classScores = new Map();
  d.results.filter((row) => row.school_id === schoolId && row.class_id === student.class_id && (!session || row.session === session) && (!term || row.term === term)).forEach((row) => {
    classScores.set(row.student_id, (classScores.get(row.student_id) || 0) + Number(row.ca_score || 0) + Number(row.exam_score || 0));
  });
  const totalScore = cardResults.reduce((sum, row) => sum + Number(row.total || 0), 0);
  const position = 1 + classMembers.filter((member) => (classScores.get(member.id) || 0) > totalScore).length;
  const attendanceRows = d.attendance.filter((row) => row.school_id === schoolId && row.student_id === studentId && row.session === session && row.term === term);
  return { student, school: d.schools.find((row) => row.id === schoolId) || null, results: cardResults, classSize: classMembers.length, position, totalScore, average: cardResults.length ? Math.round(totalScore / cardResults.length) : 0, attendance: { present: attendanceRows.filter((row) => row.status === "present").length, total: attendanceRows.length }, fees: d.studentFees.find((row) => row.school_id === schoolId && row.student_id === studentId) || null };
}
function addNotification(title, body, schoolId) { saveResource({ schoolId, resource: "notifications", record: { school_id: schoolId || SCHOOL_ID, title, body, type: "demo", read: false, created_date: today } }); }
