import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import DashboardHero from "@/components/dashboard/DashboardHero";
import TodayAttendanceCard from "@/components/dashboard/TodayAttendanceCard";
import PendingAdmissionsCard from "@/components/dashboard/PendingAdmissionsCard";
import FeeAlertsCard from "@/components/dashboard/FeeAlertsCard";
import AnnouncementsCard from "@/components/dashboard/AnnouncementsCard";
import TodayTimetableCard from "@/components/dashboard/TodayTimetableCard";
import WorkspaceCard from "@/components/dashboard/WorkspaceCard";
import EmptyState from "@/components/shared/EmptyState";
import { useSchool } from "@/contexts/SchoolContext";
import { useSummary } from "@/hooks/useResource";
import { compactNaira, naira, shortDate } from "@/lib/format";

export const Route = createFileRoute("/_authed/")({
  head: () => ({ meta: [{ title: "Dashboard · SchoolPadi" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { loading, hasWorkspace, roleName } = useSchool();
  const navigate = useNavigate();
  const summary = useSummary();

  useEffect(() => {
    if (!loading && !hasWorkspace) navigate({ to: "/register-school" });
  }, [loading, hasWorkspace, navigate]);

  if (loading || summary.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-lg bg-slate-200/70" />
        <div className="grid gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-white" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
          <div className="h-64 animate-pulse rounded-lg bg-white" />
          <div className="h-64 animate-pulse rounded-lg bg-white" />
        </div>
      </div>
    );
  }

  if (summary.error) {
    return (
      <div className="sp-card">
        <EmptyState
          title="Could not load this workspace"
          description="Your membership may have been suspended. Refresh the page or contact your school administrator."
        />
      </div>
    );
  }

  const data = summary.data;
  const counts = data.counts || {};
  const attendance = data.attendanceToday || {
    present: 0,
    late: 0,
    absent: 0,
    excused: 0,
    total: 0,
    rate: 0,
  };
  const fees = data.fees;

  const stats = {
    students: Number(counts.students || 0).toLocaleString("en-NG"),
    newStudents: counts.pendingAdmissions || 0,
    attendance: attendance.rate,
    presentToday: attendance.present,
    collectionRate: fees?.rate || 0,
    collected: fees ? compactNaira(fees.collected) : "—",
    expected: fees ? compactNaira(fees.expected) : "—",
    staff: counts.staff || 0,
    teachers: counts.teachers || 0,
  };

  const admissions = (data.pendingList || []).map((row) => ({
    id: row.id,
    name: row.applicant_name,
    guardian: row.guardian_name || "No guardian recorded",
    className: row.class_name || "—",
    date: shortDate(row.application_date || row.created_date),
    status: row.status,
  }));

  const outstanding = (data.outstandingList || []).map((row) => ({
    id: row.id,
    name: row.student_name,
    className: row.class_name || "—",
    term: row.term || "",
    balance: naira(row.balance),
    status: row.status,
  }));

  const announcements = (data.announcements || []).map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    audience: row.audience || "all",
    date: shortDate(row.published_at || row.created_date),
  }));

  const timetable = (data.timetable || []).map((row) => ({
    id: row.id,
    start: row.start_time,
    end: row.end_time,
    subject: row.subject_name,
    className: row.class_name,
  }));

  return (
    <div className="space-y-4 sm:space-y-5">
      <DashboardHero stats={{ ...stats, feesDemo: data.sources?.fees === "demo" }} roleName={data.roleName || roleName} />

      <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <div className="space-y-4">
          <TodayAttendanceCard counts={attendance} />
          <PendingAdmissionsCard rows={admissions} />
          <FeeAlertsCard rows={outstanding} source={data.sources?.fees === "demo" ? "Demo sample" : null} />
        </div>
        <div className="space-y-4">
          <AnnouncementsCard items={announcements} source={data.sources?.announcements === "demo" ? "Demo sample" : null} />
          <TodayTimetableCard entries={timetable} source={data.sources?.timetable === "demo" ? "Demo sample" : null} />
          <WorkspaceCard />
        </div>
      </div>
    </div>
  );
}
