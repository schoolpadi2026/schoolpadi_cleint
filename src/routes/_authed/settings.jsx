import {
  createFileRoute,
  Link,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import PageHeader from "@/components/shared/PageHeader";
import AccessDenied from "@/components/shared/AccessDenied";
import { useSchool } from "@/contexts/SchoolContext";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/settings")({
  head: () => ({ meta: [{ title: "School settings · SchoolPadi" }] }),
  component: SettingsLayout,
});

const TABS = [
  { label: "School profile", to: "/settings" },
  { label: "Academic", to: "/settings/academic" },
  { label: "Grading", to: "/settings/grading" },
  { label: "Fees", to: "/settings/fees" },
];

function SettingsLayout() {
  const { can } = useSchool();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  if (!can("settings.view")) return <AccessDenied module="school settings" />;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Administration"
        title="School settings"
        description="Profile, academic calendar, grading scale and fee configuration for this school."
      />

      <div className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-white p-1">
        {TABS.map((tab) => {
          const active = pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-slate-600 hover:bg-slate-50",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      <Outlet />
    </div>
  );
}
