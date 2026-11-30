import { Link, useRouterState } from "@tanstack/react-router";
import { GraduationCap } from "lucide-react";
import { visibleGroups } from "@/lib/nav";
import { useSchool } from "@/contexts/SchoolContext";
import { cn } from "@/lib/utils";

export default function Sidebar() {
  const { can, school, roleName, roleKey } = useSchool();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const groups = visibleGroups(can, roleKey);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-white lg:flex">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
          <GraduationCap className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-heading text-[17px] font-extrabold leading-none tracking-tight text-slate-900">
            SchoolPadi
          </p>
          <p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">
            School management
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group) => (
          <div key={group.label} className="mt-4 first:mt-1">
            <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  item.to === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.to);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                      )}
                    >
                      <item.icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-primary" : "text-slate-400",
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border px-4 py-3">
        <p className="truncate text-[13px] font-semibold text-slate-800">
          {school?.name}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {roleName}
        </p>
      </div>
    </aside>
  );
}
