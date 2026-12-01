import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import DataTable from "@/components/shared/DataTable";
import AccessDenied from "@/components/shared/AccessDenied";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useResource } from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import EmptyState from "@/components/shared/EmptyState";
import { downloadCsv } from "@/lib/csv";
import { fullName, naira, shortDate } from "@/lib/format";
import { academicResultsSummary, financeSummary } from "@/lib/schoolService";
import { isApiAuth } from "@/lib/authApi";
import { summarizeSubjectResults } from "@/lib/grading";

export const Route = createFileRoute("/_authed/reports")({
  head: () => ({ meta: [{ title: "Reports · SchoolPadi" }] }),
  component: ReportsPage,
});

function ReportsPage() {
  const { can, academicContext, school, schoolId } = useSchool();
  const apiMode = isApiAuth();
  const [tab, setTab] = useState("academic");
  const [classId, setClassId] = useState("");

  const allowed = can("reports.view");
  const classes = useResource("classes", { limit: 100, enabled: allowed });
  const results = useResource("results", {
    filter: {
      ...(classId ? { class_id: classId } : {}),
    },
    limit: 300,
    enabled: allowed,
  });
  const academicSummary = useQuery({
    queryKey: ["academic-results-summary", schoolId, classId, academicContext?.sessionId, academicContext?.termId],
    queryFn: () => academicResultsSummary({ class_id: classId || undefined, academic_session_id: academicContext?.sessionId, academic_term_id: academicContext?.termId }),
    enabled: apiMode && allowed && Boolean(schoolId),
  });
  const attendance = useResource("attendance", {
    filter: classId ? { class_id: classId } : {},
    limit: 500,
    enabled: allowed,
  });
  const fees = useResource("studentFees", {
    limit: 300,
    enabled: allowed && can("fees.view"),
  });
  const payments = useResource("payments", {
    limit: 300,
    enabled: allowed && can("fees.view"),
  });
  const financialSummary = useQuery({
    queryKey: ["finance-summary", schoolId, classId, academicContext?.sessionId, academicContext?.termId],
    queryFn: () => financeSummary({ class_id: classId || undefined, academic_session_id: academicContext?.sessionId, academic_term_id: academicContext?.termId }),
    enabled: apiMode && allowed && can("fees.view") && Boolean(schoolId),
  });
  const admissions = useResource("admissions", {
    limit: 300,
    enabled: allowed,
  });

  const academic = useMemo(
    () => summarizeSubjectResults(results.items.filter((item) => !apiMode || item.status === "approved"), school?.grading_scale),
    [apiMode, results.items, school?.grading_scale],
  );
  const academicRows = apiMode ? academicSummary.data?.items || [] : academic;

  const attendanceStats = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const row of attendance.items)
      if (counts[row.status] !== undefined) counts[row.status] += 1;
    const total = counts.present + counts.absent + counts.late + counts.excused;
    return {
      ...counts,
      total,
      rate: total ? Math.round((counts.present / total) * 1000) / 10 : 0,
    };
  }, [attendance.items]);

  const finance = useMemo(() => {
    if (apiMode) {
      const summary = financialSummary.data || {};
      return { billed: Number(summary.total_invoiced || 0), collected: Number(summary.total_collected || 0), balance: Number(summary.outstanding || 0), byCategory: summary.by_category || [], currency: summary.currency || "NGN" };
    }
    const billed = fees.items.reduce(
      (sum, fee) => sum + Number(fee.amount || 0) - Number(fee.discount || 0),
      0,
    );
    const collected = payments.items.reduce(
      (sum, payment) => sum + Number(payment.amount || 0),
      0,
    );
    const byCategory = {};
    for (const fee of fees.items) {
      const key = fee.description || "Other";
      byCategory[key] = byCategory[key] || {
        category: key,
        billed: 0,
        balance: 0,
      };
      byCategory[key].billed +=
        Number(fee.amount || 0) - Number(fee.discount || 0);
      byCategory[key].balance += Number(fee.balance || 0);
    }
    return {
      billed,
      collected,
      balance: Math.max(billed - collected, 0),
      byCategory: Object.values(byCategory),
    };
  }, [apiMode, financialSummary.data, fees.items, payments.items]);
  const financeMoney = (amount) => new Intl.NumberFormat(undefined, { style: "currency", currency: finance.currency || "NGN", maximumFractionDigits: 2 }).format(Number(amount || 0));

  const admissionStats = useMemo(() => {
    const counts = { pending: 0, approved: 0, rejected: 0 };
    for (const row of admissions.items)
      if (counts[row.status] !== undefined) counts[row.status] += 1;
    return counts;
  }, [admissions.items]);

  if (!allowed) return <AccessDenied module="reports" />;

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <PageHeader
          eyebrow="Insights"
          title="Reports"
          description="Academic, attendance, finance and admissions summaries for this school."
          actions={
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          }
        />

        <div className="sp-card flex flex-wrap items-center gap-2 p-3">
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="h-9 min-w-[180px] rounded-md border border-input bg-white px-2.5 text-[13px]"
          >
            <option value="">All classes</option>
            {classes.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {academicContext?.session ? <span className="text-xs font-semibold text-slate-600">Showing {academicContext.session} · {academicContext.term}</span> : null}
        </div>
      </div>

      {(!academicContext?.session || !academicContext?.term) ? (
        <div className="sp-card p-4"><EmptyState title="No academic period configured" description="Configure a school session and term before viewing period based academic, attendance and finance reports." /></div>
      ) : null}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-9 flex-wrap">
          <TabsTrigger value="academic" className="text-[12px]">
            Academic
          </TabsTrigger>
          <TabsTrigger value="attendance" className="text-[12px]">
            Attendance
          </TabsTrigger>
          {can("fees.view") ? (
            <TabsTrigger value="finance" className="text-[12px]">
              Finance
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="admissions" className="text-[12px]">
            Admissions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="academic" className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Result entries", value: results.items.length },
              { label: "Subjects", value: academic.length },
              {
                label: "Class average",
                value: `${academic.length ? Math.round((academic.reduce((s, a) => s + a.average, 0) / academic.length) * 10) / 10 : 0}%`,
              },
              {
                label: "Approved",
                value: results.items.filter((r) => r.status === "approved")
                  .length,
              },
            ].map((stat) => (
              <div key={stat.label} className="sp-card p-4">
                <p className="sp-eyebrow">{stat.label}</p>
                <p className="mt-1 font-heading text-xl font-bold text-slate-900">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
          <div className="sp-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-heading text-[15px] font-bold text-slate-900">
                Subject performance
              </h2>
              {can("reports.export") ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-[11px]"
                  onClick={() =>
                    downloadCsv("subject-performance.csv", academic, [
                      { key: "subject", label: "Subject" },
                      { key: "average", label: "Average" },
                      { key: "entries", label: "Entries" },
                      { key: "passRate", label: "Pass rate %" },
                    ])
                  }
                >
                  <Download className="h-3.5 w-3.5" /> Export
                </Button>
              ) : null}
            </div>
            <DataTable
              columns={[
                {
                  key: "subject",
                  label: "Subject",
                  render: (row) => (
                    <span className="font-semibold text-slate-900">
                      {row.subject}
                    </span>
                  ),
                },
                { key: "entries", label: "Entries" },
                {
                  key: "average",
                  label: "Average",
                  render: (row) => `${row.average}%`,
                },
                {
                  key: "passRate",
                  label: "Pass rate",
                  render: (row) => row.passRate === null || row.passRate === undefined ? "Not configured" : `${row.passRate}%`,
                },
              ]}
              rows={academicRows}
              loading={apiMode ? academicSummary.isLoading : results.isLoading}
              emptyTitle="No results for this filter"
              emptyDescription="Enter results for a class and term to see subject performance."
            />
          </div>
        </TabsContent>

        <TabsContent value="attendance" className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Records", value: attendanceStats.total },
              { label: "Present", value: attendanceStats.present },
              { label: "Absent", value: attendanceStats.absent },
              { label: "Attendance rate", value: `${attendanceStats.rate}%` },
            ].map((stat) => (
              <div key={stat.label} className="sp-card p-4">
                <p className="sp-eyebrow">{stat.label}</p>
                <p className="mt-1 font-heading text-xl font-bold text-slate-900">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                {
                  key: "date",
                  label: "Date",
                  render: (row) => shortDate(row.date),
                },
                { key: "class_name", label: "Class" },
                { key: "student_name", label: "Student" },
                { key: "status", label: "Status" },
                {
                  key: "recorded_by",
                  label: "Recorded by",
                  render: (row) => row.recorded_by || "—",
                },
              ]}
              rows={attendance.items.slice(0, 100)}
              loading={attendance.isLoading}
              emptyTitle="No attendance records"
            />
          </div>
        </TabsContent>

        {can("fees.view") ? (
          <TabsContent value="finance" className="mt-3 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="sp-card p-4">
                <p className="sp-eyebrow">Billed</p>
                <p className="mt-1 font-heading text-xl font-bold text-slate-900">
                  {financeMoney(finance.billed)}
                </p>
              </div>
              <div className="sp-card p-4">
                <p className="sp-eyebrow">Collected</p>
                <p className="mt-1 font-heading text-xl font-bold text-primary">
                  {financeMoney(finance.collected)}
                </p>
              </div>
              <div className="sp-card p-4">
                <p className="sp-eyebrow">Outstanding</p>
                <p className="mt-1 font-heading text-xl font-bold text-red-600">
                  {financeMoney(finance.balance)}
                </p>
              </div>
            </div>
            <div className="sp-card overflow-hidden">
              <DataTable
                columns={[
                  { key: "category", label: "Fee" },
                  {
                    key: "billed",
                    label: "Billed",
                    render: (row) => financeMoney(row.billed),
                  },
                  {
                    key: "balance",
                    label: "Outstanding",
                    render: (row) => financeMoney(row.balance),
                  },
                ]}
                rows={finance.byCategory}
                loading={apiMode ? financialSummary.isLoading : fees.isLoading}
                emptyTitle="No fee records"
              />
            </div>
          </TabsContent>
        ) : null}

        <TabsContent value="admissions" className="mt-3 space-y-3">
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(admissionStats).map(([key, value]) => (
              <div key={key} className="sp-card p-4">
                <p className="sp-eyebrow capitalize">{key}</p>
                <p className="mt-1 font-heading text-xl font-bold text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>
          <div className="sp-card overflow-hidden">
            <DataTable
              columns={[
                {
                  key: "applicant_name",
                  label: "Applicant",
                  render: (row) => (
                    <span className="font-semibold text-slate-900">
                      {row.applicant_name}
                    </span>
                  ),
                },
                {
                  key: "class_name",
                  label: "Class",
                  render: (row) => row.class_name || "—",
                },
                {
                  key: "application_date",
                  label: "Applied",
                  render: (row) => shortDate(row.application_date),
                },
                { key: "status", label: "Status" },
              ]}
              rows={admissions.items.slice(0, 100)}
              loading={admissions.isLoading}
              emptyTitle="No applications"
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
