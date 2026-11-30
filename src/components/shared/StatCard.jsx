import { cn } from "@/lib/utils";

export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
  className,
}) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    amber: "bg-accent/15 text-amber-600",
    slate: "bg-slate-100 text-slate-600",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className={cn("sp-card p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="sp-eyebrow">{label}</p>
          <p className="mt-2 font-heading text-2xl font-bold leading-none tracking-tight text-slate-900 sm:text-[28px]">
            {value}
          </p>
        </div>
        {Icon ? (
          <span
            className={cn(
              "grid h-9 w-9 shrink-0 place-items-center rounded-md",
              tones[tone],
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={2} />
          </span>
        ) : null}
      </div>
      {hint ? (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
