import { cn } from "@/lib/utils";

const MAP = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  present: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  recorded: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  enrolled: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  submitted: "bg-amber-50 text-amber-700 ring-amber-600/20",
  late: "bg-amber-50 text-amber-700 ring-amber-600/20",
  partial: "bg-amber-50 text-amber-700 ring-amber-600/20",
  partially_paid: "bg-amber-50 text-amber-700 ring-amber-600/20",
  issued: "bg-amber-50 text-amber-700 ring-amber-600/20",
  draft: "bg-slate-100 text-slate-600 ring-slate-500/20",
  invited: "bg-slate-100 text-slate-600 ring-slate-500/20",
  excused: "bg-sky-50 text-sky-700 ring-sky-600/20",
  rejected: "bg-red-50 text-red-700 ring-red-600/20",
  absent: "bg-red-50 text-red-700 ring-red-600/20",
  suspended: "bg-red-50 text-red-700 ring-red-600/20",
  overdue: "bg-red-50 text-red-700 ring-red-600/20",
  withdrawn: "bg-slate-100 text-slate-600 ring-slate-500/20",
  archived: "bg-slate-100 text-slate-500 ring-slate-500/20",
  inactive: "bg-slate-100 text-slate-500 ring-slate-500/20",
  cancelled: "bg-slate-100 text-slate-500 ring-slate-500/20",
  reversed: "bg-red-50 text-red-700 ring-red-600/20",
};

export default function StatusBadge({ status, label, className }) {
  const key = String(status || "").toLowerCase();
  const text = label || status || "—";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset",
        MAP[key] || "bg-slate-100 text-slate-600 ring-slate-500/20",
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {text}
    </span>
  );
}
