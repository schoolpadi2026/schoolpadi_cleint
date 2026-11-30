import { Link } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";

export default function FeeAlertsCard({ rows, source }) {
  return (
    <div className="sp-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-[15px] font-bold tracking-tight text-slate-900">
          Outstanding balances
        </h2>
        {source ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{source}</span> : null}
        <Link
          to="/fees"
          className="text-[12px] font-semibold text-primary hover:underline"
        >
          Fee register
        </Link>
      </div>
      <ul className="mt-3 divide-y divide-border/70">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-slate-900">
                {row.name}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {row.className} · {row.term}
              </p>
            </div>
            <div className="text-right">
              <p className="font-heading text-[13px] font-bold text-red-600">
                {row.balance}
              </p>
              <p className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                <AlertCircle className="h-3 w-3" /> {row.status}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
