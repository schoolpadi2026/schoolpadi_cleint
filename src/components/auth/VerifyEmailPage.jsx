import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, MailWarning } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, SubmitButton } from "@/components/auth/parts";
import { authApi } from "@/lib/authApi";

export function VerifyEmailPage() {
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  async function verify(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try { await authApi.activate({ token }); setVerified(true); }
    catch (err) { setError(err.message || "This verification link is invalid or expired."); }
    finally { setBusy(false); }
  }

  if (!token) return <AuthLayout icon={MailWarning} title="Invalid verification link" subtitle="This verification link is missing or incomplete"><p className="text-center text-sm">Request a new verification email from the registration screen.</p><Link to="/register" className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground">Register your school</Link></AuthLayout>;
  if (verified) return <AuthLayout icon={BadgeCheck} title="Email verified" subtitle="Your school administrator account is ready"><p className="text-center text-sm">You can now sign in to SchoolPadi.</p><Link to="/login" className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground">Continue to sign in</Link></AuthLayout>;
  return <AuthLayout icon={BadgeCheck} title="Verify your email" subtitle="Confirm your email address to activate your account"><AuthError>{error}</AuthError><form onSubmit={verify}><SubmitButton busy={busy} busyLabel="Verifying...">Verify email</SubmitButton></form></AuthLayout>;
}
