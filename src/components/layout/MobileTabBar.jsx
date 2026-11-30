import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  MoreHorizontal,
  GraduationCap,
  Wallet,
  Bell,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { visibleGroups } from "@/lib/nav";
import { useSchool } from "@/contexts/SchoolContext";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Home", to: "/", icon: LayoutDashboard },
  {
    label: "Students",
    to: "/students",
    icon: GraduationCap,
    perm: "students.view",
    hideForRoles: ["parent"],
  },
  { label: "Fees", to: "/fees", icon: Wallet, perm: "fees.view" },
  {
    label: "Alerts",
    to: "/notifications",
    icon: Bell,
    perm: "notifications.view",
  },
];

export default function MobileTabBar() {
  const { can, roleKey } = useSchool();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const groups = visibleGroups(can, roleKey);
  const tabs = TABS.filter(
    (tab) =>
      (!tab.perm || can(tab.perm)) &&
      !(tab.hideForRoles || []).includes(roleKey),
  );

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))`,
          }}
        >
          {tabs.map((tab) => {
            const active =
              tab.to === "/" ? pathname === "/" : pathname.startsWith(tab.to);
            return (
              <li key={tab.to}>
                <Link
                  to={tab.to}
                  className={cn(
                    "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10px] font-semibold",
                    active ? "text-primary" : "text-slate-500",
                  )}
                >
                  <tab.icon className="h-5 w-5" />
                  {tab.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-500"
            >
              <MoreHorizontal className="h-5 w-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[85vh] overflow-y-auto rounded-t-xl"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="font-heading text-base">
              All sections
            </SheetTitle>
          </SheetHeader>
          <div className="mt-2 pb-4">
            {groups.map((group) => (
              <div key={group.label} className="mt-3">
                <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  {group.label}
                </p>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setOpen(false)}
                        className="flex min-h-[44px] items-center gap-3 rounded-md px-1 text-[14px] font-medium text-slate-700"
                      >
                        <item.icon className="h-4 w-4 text-slate-400" />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
