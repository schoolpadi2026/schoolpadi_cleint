import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import AccessDenied from "@/components/shared/AccessDenied";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { useResource } from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import { reportCardData } from "@/lib/schoolService";
import { isApiAuth } from "@/lib/authApi";
import { fullName, shortDate } from "@/lib/format";

export const Route = createFileRoute("/_authed/results/report-cards")({
  head: () => ({ meta: [{ title: "Report cards Â· SchoolPadi" }] }),
  component: ReportCardsPage,
});

function ReportCardsPage() {
  const { can, schoolId, academicContext } = useSchool();
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const session = academicContext?.session || "";
  const term = academicContext?.term || "";
  const apiMode = isApiAuth();

  const allowed = can("results.view");
  const classes = useResource("classes", { limit: 100, enabled: allowed });
  const students = useResource("students", {
    filter: { class_id: classId },
    limit: 200,
    enabled: allowed && Boolean(classId),
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      "report-card",
      schoolId,
      classId,
      studentId,
      academicContext?.sessionId,
      academicContext?.termId,
    ],
    queryFn: () => reportCardData(apiMode ? { classId, studentId, academicTermId: academicContext?.termId } : { classId, studentId, session, term }),
    enabled: Boolean(schoolId && studentId && (apiMode ? academicContext?.termId : session && term)),
  });

  if (!allowed) return <AccessDenied module="report cards" />;

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <Link
          to="/results"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Results
        </Link>
        <PageHeader
          eyebrow="Academic management"
          title="Report cards"
          description="Termly report card with subject scores, grades, class position and attendance."
          actions={
            data ? (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => window.print()}
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </Button>
            ) : null
          }
        />
        <div className="sp-card grid gap-2 p-3 sm:grid-cols-2">
          <select
            value={classId}
            onChange={(event) => {
              setClassId(event.target.value);
              setStudentId("");
            }}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-[13px]"
          >
            <option value="">Select class</option>
            {classes.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={studentId}
            onChange={(event) => setStudentId(event.target.value)}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-[13px]"
            disabled={!classId}
          >
            <option value="">Select student</option>
            {students.items.map((s) => (
              <option key={s.id} value={s.id}>
                {fullName(s)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!session || !term ? (
        <div className="sp-card no-print"><EmptyState title="No academic period configured" description="Configure an academic session and term before preparing report cards." /></div>
      ) : !studentId ? (
        <div className="sp-card no-print">
          <EmptyState
            title="Choose a student"
            description="Pick a class and student to build their report card."
          />
        </div>
      ) : isLoading ? (
        <div className="h-72 animate-pulse rounded-lg bg-white" />
      ) : !data ? null : (
        <div className="mx-auto max-w-3xl rounded-lg border border-border bg-white p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <h2 className="font-heading text-xl font-extrabold tracking-tight text-slate-900">
                {data.school?.name}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {data.school?.address}
                {data.school?.state ? `, ${data.school.state}` : ""}
              </p>
              {data.school?.motto ? (
                <p className="mt-1 text-[11px] italic text-slate-500">
                  â€œ{data.school.motto}â€
                </p>
              ) : null}
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Termly report card
              </p>
              <p className="text-[12px] text-slate-600">
                {session} Â· {term}
              </p>
            </div>
          </div>

          <div className="grid gap-3 py-4 sm:grid-cols-4">
            {[
              { label: "Student", value: fullName(data.student) },
              { label: "Admission no", value: data.student.admission_no },
              { label: "Class", value: data.student.class_name },
              {
                label: "Position",
                value: data.position
                  ? `${data.position} of ${data.classSize}`
                  : "â€”",
              },
            ].map((item) => (
              <div key={item.label}>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {item.label}
                </p>
                <p className="text-[13px] font-medium text-slate-900">
                  {item.value || "â€”"}
                </p>
              </div>
            ))}
          </div>

          <table className="w-full text-left">
            <thead>
              <tr className="border-y border-border bg-slate-50">
                <th className="px-2 py-2 text-[11px] font-semibold uppercase text-slate-500">
                  Subject
                </th>
                <th className="px-2 py-2 text-[11px] font-semibold uppercase text-slate-500">
                  CA
                </th>
                <th className="px-2 py-2 text-[11px] font-semibold uppercase text-slate-500">
                  Exam
                </th>
                <th className="px-2 py-2 text-[11px] font-semibold uppercase text-slate-500">
                  Total
                </th>
                <th className="px-2 py-2 text-[11px] font-semibold uppercase text-slate-500">
                  Grade
                </th>
                <th className="px-2 py-2 text-[11px] font-semibold uppercase text-slate-500">
                  Remark
                </th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((row) => (
                <tr key={row.id} className="border-b border-border/70">
                  <td className="px-2 py-1.5 text-[12px] font-medium text-slate-900">
                    {row.subject_name}
                  </td>
                  <td className="px-2 py-1.5 text-[12px]">
                    {row.ca_score ?? "â€”"}
                  </td>
                  <td className="px-2 py-1.5 text-[12px]">
                    {row.exam_score ?? "â€”"}
                  </td>
                  <td className="px-2 py-1.5 text-[12px] font-semibold">
                    {row.total ?? "â€”"}
                  </td>
                  <td className="px-2 py-1.5 text-[12px]">
                    {row.grade || "â€”"}
                  </td>
                  <td className="px-2 py-1.5 text-[12px] text-slate-600">
                    {row.remark || "â€”"}
                  </td>
                </tr>
              ))}
              {!data.results.length ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-2 py-6 text-center text-[12px] text-muted-foreground"
                  >
                    No results have been entered for this term.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Subjects", value: data.results.length },
              { label: "Total score", value: data.totalScore },
              { label: "Average", value: `${data.average}%` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-border bg-slate-50/60 px-3 py-2"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {item.label}
                </p>
                <p className="font-heading text-[15px] font-bold text-slate-900">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Attendance
              </p>
              <p className="text-[13px] text-slate-800">
                {data.attendance.present} present of {data.attendance.total}{" "}
                days recorded
              </p>
            </div>
            <div className="rounded-md border border-border px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Generated
              </p>
              <p className="text-[13px] text-slate-800">
                {shortDate(new Date().toISOString())}
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <div className="h-8 border-b border-dashed border-slate-300" />
              <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">
                Class teacher
              </p>
            </div>
            <div>
              <div className="h-8 border-b border-dashed border-slate-300" />
              <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">
                Head teacher
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


