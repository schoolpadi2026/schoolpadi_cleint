import { Link } from "@tanstack/react-router";
import {
  Bell,
  LogOut,
  Search,
  Settings2,
  UserRound,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSchool } from "@/contexts/SchoolContext";
import { useResource } from "@/hooks/useResource";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function Topbar() {
  const {
    school,
    roleName,
    can,
    academicContext,
    changeAcademicContext,
  } = useSchool();
  const { user, logout } = useAuth();
  const notifications = useResource("notifications", { limit: 100 });
  const sessions = useResource("sessions", { limit: 100 });
  const periodOptions = sessions.items.flatMap((session) =>
    (Array.isArray(session.terms) ? session.terms : []).map((entry) => {
      const term = typeof entry === "string" ? entry : entry.name;
      const termStatus = session.term_statuses?.[term]
        || (session.status === "active" && term === (session.current_term || school?.current_term) ? "active" : "closed");
      return { value: `${session.id}::${term}`, sessionId: session.id, term, session: session.name, sessionStatus: session.status || "closed", termStatus };
    }),
  );
  const hasUnread = notifications.items.some((item) => !item.read);
  const initials = (user?.full_name || school?.name || "SP")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <div className="min-w-0 flex-1 lg:flex-none">
          <div className="flex w-full items-center gap-2 rounded-md border border-border bg-white px-2.5 py-1.5 text-left lg:min-w-[240px]">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded bg-primary/10 font-heading text-[11px] font-bold text-primary">
                {(school?.name || "S").slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold leading-tight text-slate-900">
                  {school?.name || "Select school"}
                </span>
                <span className="block truncate text-[11px] leading-tight text-muted-foreground">
                  {roleName}
                </span>
              </span>
          </div>
        </div>

        <div className="hidden flex-1 items-center md:flex">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Link
              to="/students"
              className="flex h-9 w-full items-center rounded-md border border-border bg-slate-50 pl-8 pr-3 text-[13px] text-slate-400 hover:bg-white"
            >
              Search students or staff
            </Link>
          </div>
        </div>

        {periodOptions.length ? (
          <div className="flex min-w-0 flex-col items-end gap-0.5">
            <select
              aria-label="Academic session and term"
              className="h-8 max-w-[150px] rounded-md border border-border bg-white px-2 text-[11px] font-semibold text-slate-700 sm:max-w-[220px] sm:text-xs"
              value={academicContext?.sessionId ? `${academicContext.sessionId}::${academicContext.term}` : ""}
              onChange={(event) => {
                const [sessionId, ...termParts] = event.target.value.split("::");
                changeAcademicContext({ sessionId, term: termParts.join("::") }).catch((error) => toast.error(error.message));
              }}
            >
              {periodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.session} · {option.term}{option.sessionStatus !== "active" || option.termStatus !== "active" ? " (Closed)" : ""}
                </option>
              ))}
            </select>
            <span className={cn("hidden text-[10px] font-semibold sm:block", academicContext?.isActive ? "text-emerald-700" : "text-amber-700")}>
              {academicContext?.isActive ? "Open for records" : "Closed period · read only"}
            </span>
          </div>
        ) : can("settings.edit") ? (
          <Link to="/settings/academic" className="max-w-[150px] text-right text-[11px] font-semibold text-primary hover:underline sm:max-w-none">
            Set up session
          </Link>
        ) : (
          <span className="max-w-[120px] text-right text-[10px] text-muted-foreground sm:max-w-none">No academic period</span>
        )}

        <span className="hidden rounded-md bg-amber-50 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 sm:inline-flex" title="Changes are stored only in this browser">
          Demo mode
        </span>

        <Link
          to="/notifications"
          className="relative grid h-9 w-9 place-items-center rounded-md text-slate-500 hover:bg-slate-100"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {hasUnread ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" /> : null}
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger className="grid h-9 w-9 place-items-center rounded-full bg-slate-900 font-heading text-[11px] font-bold text-white">
            {initials}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-[13px] font-semibold text-slate-900">
              {user?.full_name || "Signed in"}
              <span className="mt-0.5 block truncate text-[11px] font-normal text-muted-foreground">
                {user?.email}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings" className="cursor-pointer text-[13px]">
                <UserRound className="mr-2 h-3.5 w-3.5" /> My profile
              </Link>
            </DropdownMenuItem>
            {can("settings.view") ? (
              <DropdownMenuItem asChild>
                <Link to="/settings" className="cursor-pointer text-[13px]">
                  <Settings2 className="mr-2 h-3.5 w-3.5" /> School settings
                </Link>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => logout()}
              className={cn("cursor-pointer text-[13px] text-red-600")}
            >
              <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
