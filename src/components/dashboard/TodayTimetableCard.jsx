import { Link } from "@tanstack/react-router";
import { Clock3 } from "lucide-react";

export default function TodayTimetableCard({ entries, source }) {
  return (
    <div className="sp-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock3 className="h-4 w-4 text-primary" />
          <h2 className="font-heading text-[15px] font-bold tracking-tight text-slate-900">
            Today
          </h2>
          {source ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{source}</span> : null}
        </div>
        <Link
          to="/timetable"
          className="text-[12px] font-semibold text-primary hover:underline"
        >
          Timetable
        </Link>
      </div>
      <ul className="mt-3 space-y-2">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center gap-3 rounded-md border border-border bg-slate-50/60 px-3 py-2"
          >
            <div className="w-14 shrink-0">
              <p className="font-heading text-[12px] font-bold text-slate-900">
                {entry.start}
              </p>
              <p className="text-[10px] text-slate-400">{entry.end}</p>
            </div>
            <div className="min-w-0 flex-1 border-l border-border pl-3">
              <p className="truncate text-[12px] font-semibold text-slate-900">
                {entry.subject}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {entry.className}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
