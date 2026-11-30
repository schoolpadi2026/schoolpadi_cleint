import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AuthGateError, requireSignedIn } from "@/components/auth/AuthGate";
import { SchoolProvider } from "@/contexts/SchoolContext";
import AppShell from "@/components/layout/AppShell";

export const Route = createFileRoute("/_authed")({
  ssr: false,
  beforeLoad: requireSignedIn,
  errorComponent: AuthGateError,
  component: AuthedLayout,
});

function AuthedLayout() {
  return (
    <SchoolProvider>
      <AppShell>
        <Outlet />
      </AppShell>
    </SchoolProvider>
  );
}
