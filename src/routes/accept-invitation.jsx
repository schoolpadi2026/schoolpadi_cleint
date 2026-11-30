import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthLink } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { authApi, isApiAuth } from "@/lib/authApi";

export const Route = createFileRoute("/accept-invitation")({ ssr: false, component: AcceptInvitationPage });

function AcceptInvitationPage() {
  const { user, isLoadingAuth } = useAuth();
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const returnTo = `${window.location.pathname}${window.location.search}`;
  async function accept() {
    setBusy(true);
    setMessage("");
    try {
      await authApi.acceptInvitation({ token });
      window.location.assign("/");
    } catch (error) { setMessage(error.message || "Could not accept this invitation."); setBusy(false); }
  }
  return <AuthLayout title="Accept school invitation" subtitle="Join the school that invited you">
    {!isApiAuth() ? <p className="text-center text-sm text-muted-foreground">Invitation acceptance is available after backend sign-in is enabled.</p> : !token ? <p className="text-center text-sm text-destructive">This invitation link is missing its token.</p> : isLoadingAuth ? <p className="text-center text-sm text-muted-foreground">Checking your sign-in…</p> : user ? <>
      <p className="mb-4 text-center text-sm text-muted-foreground">Signed in as <strong>{user.email}</strong>. Continue to accept this invitation.</p>
      {message && <p role="alert" className="mb-3 text-sm text-destructive">{message}</p>}
      <Button className="w-full" disabled={busy} onClick={accept}>{busy ? "Accepting…" : "Accept invitation"}</Button>
    </> : <div className="space-y-3 text-center text-sm">
      <p>Sign in or create an account using the invited email address, then return here to accept.</p>
      <AuthLink to="/login" returnTo={returnTo} className="inline-flex h-11 w-full items-center justify-center rounded-md bg-primary font-medium text-primary-foreground">Sign in</AuthLink>
      <AuthLink to="/register" returnTo={returnTo} className="inline-flex h-11 w-full items-center justify-center rounded-md border font-medium">Create account</AuthLink>
    </div>}
  </AuthLayout>;
}

