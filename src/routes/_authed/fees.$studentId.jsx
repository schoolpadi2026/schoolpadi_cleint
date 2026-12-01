import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useDemoFn } from "@/hooks/useDemoFn";
import { ArrowLeft, Printer, Receipt } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import DataTable from "@/components/shared/DataTable";
import StatusBadge from "@/components/shared/StatusBadge";
import AccessDenied from "@/components/shared/AccessDenied";
import { Button } from "@/components/ui/button";
import { useSchool } from "@/contexts/SchoolContext";
import { studentProfile } from "@/lib/schoolService";
import { fullName, shortDate } from "@/lib/format";

export const Route = createFileRoute("/_authed/fees/$studentId")({
  head: () => ({ meta: [{ title: "Fee statement Â· SchoolPadi" }] }),
  component: FeeStatementPage,
});

function FeeStatementPage() {
  const { studentId } = Route.useParams();
  const { schoolId, can, academicContext } = useSchool();
  const fetchProfile = useDemoFn(studentProfile);

  const { data, isLoading, error } = useQuery({
    queryKey: ["statement", schoolId, studentId, academicContext?.sessionId, academicContext?.term],
    queryFn: () =>
      fetchProfile({ data: { studentId } }),
    enabled: Boolean(schoolId) && can("fees.view"),
  });

  if (!can("fees.view")) return <AccessDenied module="fee statements" />;
  if (isLoading)
    return <div className="h-64 animate-pulse rounded-lg bg-white" />;
  if (error) return <AccessDenied module="this statement" />;

  const billed = data.fees.reduce(
    (sum, fee) => sum + Number(fee.amount || 0) - Number(fee.discount || 0),
    0,
  );
  const paid = data.fees.reduce((sum, fee) => sum + Number(fee.paid || 0), 0);
  const balance = data.fees.reduce((sum, fee) => sum + Number(fee.balance || 0), 0);
  const currency = data.fees?.[0]?.currency || data.payments?.[0]?.currency || "NGN";
  const money = (amount) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount || 0));

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <Link
          to="/fees"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Fees
        </Link>
        <PageHeader
          eyebrow="Fee statement"
          title={fullName(data.student)}
          description={`${data.student.admission_no || "No admission number"} Â· ${data.student.class_name || "No class"} Â· ${academicContext?.session || "No session"} ${academicContext?.term || ""}`}
          actions={
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" /> Print statement
            </Button>
          }
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Billed</p>
          <p className="mt-1 font-heading text-lg font-bold text-slate-900">
            {money(billed)}
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Paid</p>
          <p className="mt-1 font-heading text-lg font-bold text-primary">
            {money(paid)}
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Balance</p>
          <p className="mt-1 font-heading text-lg font-bold text-red-600">
            {money(balance)}
          </p>
        </div>
      </div>

      <div className="sp-card overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-heading text-[15px] font-bold text-slate-900">
            Charges
          </h2>
        </div>
        <DataTable
          columns={[
            {
              key: "description",
              label: "Fee",
              render: (row) => row.description || "â€”",
            },
            { key: "term", label: "Term", render: (row) => row.term || "â€”" },
            {
              key: "amount",
              label: "Amount",
              render: (row) => money(row.amount),
            },
            {
              key: "discount",
              label: "Discount",
              render: (row) => money(row.discount),
            },
            { key: "paid", label: "Paid", render: (row) => money(row.paid) },
            {
              key: "balance",
              label: "Balance",
              render: (row) => (
                <span className="font-semibold text-red-600">
                  {money(row.balance)}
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
          emptyTitle="No charges"
          emptyDescription="No fees have been billed to this student yet."
        />
      </div>

      <div className="sp-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Receipt className="h-4 w-4 text-primary" />
          <h2 className="font-heading text-[15px] font-bold text-slate-900">
            Payment history
          </h2>
        </div>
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
              render: (row) => (
                <span className="font-semibold">{money(row.amount)}</span>
              ),
            },
            {
              key: "method",
              label: "Method",
              render: (row) => row.method || "Cash",
            },
            {
              key: "reference",
              label: "Reference",
              render: (row) => row.reference || "â€”",
            },
            { key: "term", label: "Term", render: (row) => row.term || "â€”" },
          ]}
          rows={data.payments}
          emptyTitle="No payments yet"
        />
      </div>

      <p className="text-[11px] text-muted-foreground">
        Payments are received at the school office. This statement is for the{" "}
        {academicContext?.session || "current"} session.
      </p>
    </div>
  );
}


