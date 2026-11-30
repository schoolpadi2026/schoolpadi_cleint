// Data service boundary for the school workspace. This build wires the
// interface to the browser demo adapter; a future backend adapter can replace
// this wiring without changing page components.
import * as demoService from "@/lib/demo-data";

export const schoolService = Object.freeze({ ...demoService });

export const {
  approveResults,
  convertAdmission,
  countResource,
  dashboardSummary,
  deleteResource,
  deleteRole,
  getSession,
  getAcademicContext,
  importStudents,
  inviteMember,
  listResource,
  markNotificationsRead,
  previewDemoFile,
  recordPayment,
  registerSchool,
  reportCardData,
  resetDemoData,
  saveAnnouncement,
  saveAttendance,
  saveMembershipRole,
  saveResource,
  saveRole,
  selectAcademicContext,
  setAcademicSessionStatus,
  setAcademicTermStatus,
  studentProfile,
} = schoolService;
