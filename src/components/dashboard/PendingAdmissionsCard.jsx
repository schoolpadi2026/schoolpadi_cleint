import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";

export default function PendingAdmissionsCard({ rows }) {
  return (
    <div className="sp-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div>
          <h2 className="font-heading text-[15px] font-bold tracking-tight text-slate-900">
            Pending admissions
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {rows.length} applications waiting for review
          </p>
        </div>
        <Link
          to="/admissions"
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline"
        >
          Open <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left">
          <thead>
            <tr className="border-b border-border bg-slate-50/60">
              <th className="sp-table-head px-4 py-2 sm:px-5">Applicant</th>
              <th className="sp-table-head px-4 py-2">Class</th>
              <th className="sp-table-head px-4 py-2">Applied</th>
              <th className="sp-table-head px-4 py-2 sm:px-5">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-border/70 last:border-0"
              >
                <td className="px-4 py-2.5 sm:px-5">
                  <p className="text-[13px] font-semibold text-slate-900">
                    {row.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {row.guardian}
                  </p>
                </td>
                <td className="px-4 py-2.5 text-[12px] text-slate-600">
                  {row.className}
                </td>
                <td className="px-4 py-2.5 text-[12px] text-slate-600">
                  {row.date}
                </td>
                <td className="px-4 py-2.5 sm:px-5">
                  <StatusBadge status={row.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
