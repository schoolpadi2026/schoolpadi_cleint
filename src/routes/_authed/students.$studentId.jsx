import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useDemoFn } from "@/hooks/useDemoFn";
import { ArrowLeft, CalendarCheck2, Wallet } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import DataTable from "@/components/shared/DataTable";
import AccessDenied from "@/components/shared/AccessDenied";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useSchool } from "@/contexts/SchoolContext";
import { studentProfile } from "@/lib/schoolService";
import { fullName, shortDate, naira } from "@/lib/format";

export const Route = createFileRoute("/_authed/students/$studentId")({
  head: () => ({ meta: [{ title: "Student profile Â· SchoolPadi" }] }),
  component: StudentProfilePage,
});

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-0.5 text-[13px] text-slate-800">{value || "â€”"}</p>
    </div>
  );
}

function StudentProfilePage() {
  const { studentId } = Route.useParams();
  const { schoolId, can, academicContext } = useSchool();
  const fetchProfile = useDemoFn(studentProfile);
  const [tab, setTab] = useState("overview");

  const { data, isLoading, error } = useQuery({
    queryKey: ["student", schoolId, studentId, academicContext?.sessionId, academicContext?.term],
    queryFn: () =>
      fetchProfile({ data: { studentId } }),
    enabled: Boolean(schoolId) && can("students.view"),
  });

  if (!can("students.view")) return <AccessDenied module="student profiles" />;
  if (isLoading)
    return <div className="h-64 animate-pulse rounded-lg bg-white" />;
  if (error) return <AccessDenied module="this student" />;

  const student = data.student;
  const attendanceCount = data.attendance.filter(
    (a) => a.status === "present",
  ).length;
  const billed = data.fees.reduce(
    (sum, fee) => sum + Number(fee.amount || 0) - Number(fee.discount || 0),
    0,
  );
  const balance = data.fees.reduce(
    (sum, fee) => sum + Number(fee.balance || 0),
    0,
  );

  return (
    <div className="space-y-4">
      <Link
        to="/students"
        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All students
      </Link>

      <div className="sp-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary/10 font-heading text-lg font-bold text-primary">
          {(student.first_name?.[0] || "") + (student.last_name?.[0] || "")}
        </span>
        <div className="min-w-0 flex-1">
          <PageHeader
            title={fullName(student)}
            description={`${student.admission_no || "No admission number"} Â· ${student.class_name || "No class"}`}
          />
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={student.status} />
          {can("fees.view") ? (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/fees/$studentId" params={{ studentId }}>
                <Wallet className="h-3.5 w-3.5" /> Fee statement
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Attendance</p>
          <p className="mt-1 font-heading text-xl font-bold text-slate-900">
            {attendanceCount}
            <span className="text-[12px] font-medium text-muted-foreground">
              {" "}
              of {data.attendance.length} days present
            </span>
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Billed this session</p>
          <p className="mt-1 font-heading text-xl font-bold text-slate-900">
            {naira(billed)}
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Outstanding</p>
          <p className="mt-1 font-heading text-xl font-bold text-red-600">
            {naira(balance)}
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-9 flex-wrap">
          <TabsTrigger value="overview" className="text-[12px]">
            Overview
          </TabsTrigger>
          <TabsTrigger value="guardians" className="text-[12px]">
            Guardians
          </TabsTrigger>
          <TabsTrigger value="attendance" className="text-[12px]">
            Attendance
          </TabsTrigger>
          <TabsTrigger value="results" className="text-[12px]">
            Results
          </TabsTrigger>
          <TabsTrigger value="fees" className="text-[12px]">
            Fees
          </TabsTrigger>
          <TabsTrigger value="timetable" className="text-[12px]">
            Timetable
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-3">
          <div className="sp-card grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
            <Detail label="Admission number" value={student.admission_no} />
            <Detail label="Class" value={student.class_name} />
            <Detail label="Gender" value={student.gender} />
            <Detail
              label="Date of birth"
              value={shortDate(student.date_of_birth)}
            />
            <Detail
              label="Admitted"
              value={shortDate(student.admission_date)}
            />
            <Detail label="Session" value={student.session} />
            <Detail label="Parent / guardian" value={student.parent_name} />
            <Detail label="Parent phone" value={student.parent_phone} />
            <Detail label="Parent email" value={student.parent_email} />
            <Detail
              label="Emergency contact"
              value={student.emergency_contact}
            />
            <div className="sm:col-span-3">
              <Detail label="Home address" value={student.address} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="guardians" className="mt-3">
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                {
                  key: "name",
                  label: "Guardian",
                  render: (row) => row.full_name || row.student_name,
                },
                {
                  key: "relationship",
                  label: "Relationship",
                  render: (row) => row.relationship || "â€”",
                },
                {
                  key: "email",
                  label: "Email",
                  render: (row) => row.email || row.parent_email || "â€”",
                },
                {
                  key: "phone",
                  label: "Phone",
                  render: (row) => row.phone || "â€”",
                },
              ]}
              rows={data.parents.length ? data.parents : data.links}
              emptyTitle="No guardian linked"
              emptyDescription="Link a parent account from the Parents page to give them access to this student's records."
            />
          </div>
        </TabsContent>

        <TabsContent value="attendance" className="mt-3">
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                {
                  key: "date",
                  label: "Date",
                  render: (row) => shortDate(row.date),
                },
                { key: "class_name", label: "Class" },
                {
                  key: "status",
                  label: "Status",
                  render: (row) => <StatusBadge status={row.status} />,
                },
                {
                  key: "note",
                  label: "Note",
                  render: (row) => row.note || "â€”",
                },
              ]}
              rows={data.attendance}
              emptyTitle="No attendance recorded"
              emptyDescription="Attendance appears here once a teacher marks the class register."
            />
          </div>
        </TabsContent>

        <TabsContent value="results" className="mt-3">
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                { key: "subject_name", label: "Subject" },
                { key: "session", label: "Session" },
                { key: "term", label: "Term" },
                { key: "ca_score", label: "CA", render: (row) => row.ca_score ?? "—" },
                { key: "exam_score", label: "Exam", render: (row) => row.exam_score ?? "—" },
                {
                  key: "total",
                  label: "Total",
                  render: (row) => (
                    <span className="font-semibold">{row.total ?? "—"}</span>
                  ),
                },
                { key: "grade", label: "Grade", render: (row) => row.grade ?? "—" },
                { key: "remark", label: "Remark", render: (row) => row.remark ?? "—" },
                {
                  key: "status",
                  label: "Status",
                  render: (row) => <StatusBadge status={row.status} />,
                },
              ]}
              rows={data.results}
              emptyTitle="No results yet"
              emptyDescription="Results entered for this student's class appear here."
            />
          </div>
        </TabsContent>

        <TabsContent value="fees" className="mt-3 space-y-3">
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                { key: "description", label: "Fee" },
                { key: "term", label: "Term" },
                {
                  key: "amount",
                  label: "Amount",
                  render: (row) => naira(row.amount),
                },
                {
                  key: "paid",
                  label: "Paid",
                  render: (row) => naira(row.paid),
                },
                {
                  key: "balance",
                  label: "Balance",
                  render: (row) => (
                    <span className="font-semibold text-red-600">
                      {naira(row.balance)}
                    </span>
                  ),
                },
                {
                  key: "status",
                  label: "Status",
                  render: (row) => <StatusBadge status={row.status} />,
                },
              ]}
              rows={data.fees}
              emptyTitle="No fees billed"
              emptyDescription="Assign a fee structure to this student to start billing."
            />
          </div>
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                {
                  key: "paid_on",
                  label: "Date",
                  render: (row) => shortDate(row.paid_on),
                },
                {
                  key: "amount",
                  label: "Amount",
                  render: (row) => naira(row.amount),
                },
                { key: "method", label: "Method" },
                {
                  key: "reference",
                  label: "Reference",
                  render: (row) => row.reference || "â€”",
                },
                {
                  key: "recorded_by",
                  label: "Recorded by",
                  render: (row) => row.recorded_by || "â€”",
                },
              ]}
              rows={data.payments}
              emptyTitle="No payments recorded"
            />
          </div>
        </TabsContent>

        <TabsContent value="timetable" className="mt-3">
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                { key: "day", label: "Day" },
                { key: "start_time", label: "Start" },
                { key: "end_time", label: "End" },
                { key: "subject_name", label: "Subject" },
                {
                  key: "teacher_name",
                  label: "Teacher",
                  render: (row) => row.teacher_name || "â€”",
                },
              ]}
              rows={[...data.timetable].sort((a, b) =>
                `${a.day}${a.start_time}`.localeCompare(
                  `${b.day}${b.start_time}`,
                ),
              )}
              emptyTitle="No timetable"
              emptyDescription="The class timetable will appear here once published."
            />
          </div>
        </TabsContent>
      </Tabs>

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <CalendarCheck2 className="h-3.5 w-3.5" /> Records are limited to this
        student in this school only.
      </p>
    </div>
  );
}


