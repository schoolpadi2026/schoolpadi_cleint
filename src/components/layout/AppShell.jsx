import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import MobileTabBar from "@/components/layout/MobileTabBar";
import { useSchool } from "@/contexts/SchoolContext";
import { Link } from "@tanstack/react-router";

export default function AppShell({ children }) {
  const { loading, hasWorkspace, membershipConflict, academicContext, can } = useSchool();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-[12px] text-muted-foreground">
            Loading your school workspace…
          </p>
        </div>
      </div>
    );
  }

  if (!hasWorkspace) {
    return (
      <div className="min-h-screen bg-background px-4 py-8 sm:px-6">
        {membershipConflict ? (
          <div role="alert" className="mx-auto mb-4 max-w-3xl rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            This account has more than one school membership. Workspace access is paused until the membership conflict is resolved.
          </div>
        ) : null}
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="lg:pl-60">
        <Topbar />
        {membershipConflict ? (
          <div role="alert" className="mx-auto mt-4 max-w-[1400px] rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            This account has more than one school membership. Workspace access is paused until the membership conflict is resolved.
          </div>
        ) : null}
        {!membershipConflict && (!academicContext?.session || !academicContext?.term) ? (
          <div role="status" className="mx-auto mt-4 flex max-w-[1400px] flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>No academic session or term is configured. Period based records are unavailable.</span>
            {can("settings.edit") ? <Link to="/settings/academic" className="font-semibold underline">Configure academic calendar</Link> : null}
          </div>
        ) : academicContext && !academicContext.isActive ? (
          <div role="status" className="mx-auto mt-4 max-w-[1400px] rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            You are viewing a closed academic period. New attendance, results and fee records are disabled.
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>
      <MobileTabBar />
    </div>
  );
}
