import { ArrowLeft, ArrowRight, Building2, Check, Lock, Mail, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { demoRegister, verifyDemoRegistration, resendDemoCode } from "@/lib/demo-auth";
import { authApi, isApiAuth } from "@/lib/authApi";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { MfaFlow } from "@/components/auth/MfaFlow";
import { MfaScreen } from "@/components/auth/MfaParts";
import {
  AuthError,
  AuthLink,
  GoogleButton,
  OrDivider,
  SubmitButton,
} from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { safeReturnTo } from "@/lib/authReturnTo";
import { Button } from "@/components/ui/button";
import { NIGERIAN_STATES, TERMS } from "@/lib/format";

const isAlreadyVerified = (err) =>
  err?.status === 400 && /already verified/i.test(err?.message ?? "");

/**
 * The /register page: register → OTP → verifyOtp → setToken. Registration alone
 * does not sign the user in (the account is unverified), so the code step is never
 * skipped and loginViaEmailPassword is never called right after register.
 */
export function RegisterPage() {
  return isApiAuth() ? <ApiOnboarding /> : <DemoRegisterPage />;
}

function DemoRegisterPage() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState("form");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState(null);

  async function register(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      if (isApiAuth()) await authApi.register({ email, password });
      else await demoRegister({ email, password });
      setStep("otp");
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = isApiAuth() ? await authApi.activate({ email, code: otpCode }) : await verifyDemoRegistration(email, otpCode);
      if (result?.mfa_required) { setMfaChallenge(result); return; }
      window.location.href = returnTo;
    } catch (err) {
      // Verified server-side but the answer never arrived: the code is spent and
      // there is no token, so the only way forward is a normal sign-in.
      if (isAlreadyVerified(err)) setStep("already_verified");
      else setError(err.message || "Invalid verification code");
      setBusy(false);
    }
  }

  async function resend() {
    setError("");
    try {
      if (isApiAuth()) { await authApi.resendActivation({ email }); toast("If your account is pending, a code will be sent to your email."); }
      else { await resendDemoCode(email); toast("Demo code ready", { description: "Enter 123456. No email is sent." }); }
    } catch (err) {
      if (isAlreadyVerified(err)) setStep("already_verified");
      else setError(err.message || "Failed to resend code");
    }
  }

  // The account is verified; the second sign-in step replaces the whole page and finishes signing in.
  if (mfaChallenge)
    return (
      <MfaScreen>
        <MfaFlow challenge={mfaChallenge} returnTo={returnTo} />
      </MfaScreen>
    );

  if (step === "already_verified") {
    return (
      <AuthLayout
        icon={UserPlus}
        title="Create your account"
        subtitle="Sign up to get started"
      >
        <p className="mb-4 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{email}</span> is
          already verified. Sign in to continue.
        </p>
        <AuthLink
          to="/login"
          returnTo={returnTo}
          className="inline-flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Sign in
        </AuthLink>
      </AuthLayout>
    );
  }

  if (step === "otp") {
    return (
      <AuthLayout
        icon={UserPlus}
        title="Create your account"
        subtitle="Sign up to get started"
      >
        <form onSubmit={verify}>
          <p className="mb-4 text-sm text-muted-foreground">
            {isApiAuth() ? "Enter the verification code sent to" : <>Demo verification code: <span className="font-semibold">123456</span>. Enter it to continue for{" "}</>}
            <span className="font-medium text-foreground">{email}</span>.
          </p>
          <AuthError>{error}</AuthError>
          <div className="mb-6 flex justify-center">
            <InputOTP
              maxLength={6}
              value={otpCode}
              onChange={setOtpCode}
              autoFocus
              autoComplete="one-time-code"
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
          <SubmitButton
            busy={busy}
            busyLabel="Verifying..."
            disabled={busy || otpCode.length < 6}
          >
            Verify
          </SubmitButton>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Didn't receive the code?{" "}
            <button
              type="button"
              onClick={resend}
              className="font-medium text-primary hover:underline"
            >
              Resend
            </button>
          </p>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title="Create your account"
      subtitle="Sign up to get started"
    >
      {!isApiAuth() && <><GoogleButton returnTo={returnTo} onError={setError} /><OrDivider /></>}
      <AuthError>{error}</AuthError>
      <form onSubmit={register} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="register-email">Email</Label>
          <div className="relative">
            <Mail
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 pl-10"
              disabled={busy}
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="register-password">Password</Label>
          <div className="relative">
            <Lock
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 pl-10"
              disabled={busy}
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="register-confirm">Confirm password</Label>
          <div className="relative">
            <Lock
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-12 pl-10"
              disabled={busy}
              required
            />
          </div>
        </div>
        <SubmitButton busy={busy} busyLabel="Creating account...">
          Create account
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <AuthLink to="/login" returnTo={returnTo}>
          Log in
        </AuthLink>
      </p>
    </AuthLayout>
  );
}

function ApiOnboarding() {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [administrator, setAdministrator] = useState({ full_name: "", email: "", password: "", confirm: "", phone: "" });
  const [school, setSchool] = useState({ name: "", type: "Combined school", email: "", phone: "", address: "", state: "", lga: "", website: "", motto: "", logo_url: "" });
  const [academic, setAcademic] = useState({ session: "", term: "First Term", start_date: "", end_date: "", terms_per_year: 3, levels: ["Primary", "Junior Secondary"] });
  const steps = ["Administrator", "School information", "Academic setup"];
  const update = (setter) => (event) => setter((current) => ({ ...current, [event.target.name]: event.target.value }));
  const toggleLevel = (level) => setAcademic((current) => ({ ...current, levels: current.levels.includes(level) ? current.levels.filter((item) => item !== level) : [...current.levels, level] }));

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (administrator.password !== administrator.confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const { confirm: _confirm, ...account } = administrator;
      await authApi.register({ administrator: account, school, academic });
      setDone(true);
    } catch (err) { setError(err.message || "Could not submit school registration."); }
    finally { setBusy(false); }
  }

  if (done) return <AuthLayout icon={Mail} title="Check your email" subtitle="Your school registration was submitted">
    <p className="text-center text-sm text-foreground">If this email address can be registered, we sent a verification link. You can sign in after verifying your email.</p>
    <AuthLink to="/login" className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90">Continue to sign in</AuthLink>
    <button type="button" className="mt-3 w-full text-sm font-medium text-primary hover:underline" onClick={async () => { try { await authApi.resendActivation({ email: administrator.email }); } catch { setError("The verification email could not be sent right now."); } }}>Resend verification email</button>
  </AuthLayout>;

  const field = (label, name, value, setter, options = {}) => <div className="space-y-2" key={name}>
    <Label htmlFor={`onboard-${name}`}>{label}</Label>
    {options.select ? <select id={`onboard-${name}`} name={name} value={value} onChange={update(setter)} className="h-12 w-full rounded-md border border-input bg-white px-3 text-sm" required={options.required}>{options.select.map((item) => <option key={item.value ?? item} value={item.value ?? item}>{item.label ?? item}</option>)}</select> : <Input id={`onboard-${name}`} name={name} type={options.type || "text"} value={value} onChange={update(setter)} className="h-12" required={options.required} minLength={options.minLength} autoComplete={options.autoComplete} />}
  </div>;

  return <AuthLayout icon={Building2} title="Register your school" subtitle="Set up your school workspace and administrator account">
    <ol className="mb-5 flex flex-wrap gap-2">{steps.map((label, index) => <li key={label} className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${step === index ? "border-primary bg-primary/10 text-primary" : index < step ? "border-primary/30 text-primary" : "text-slate-400"}`}><span className="mr-1">{index < step ? "✓" : index + 1}</span>{label}</li>)}</ol>
    <AuthError>{error}</AuthError>
    <form onSubmit={step === 2 ? submit : (event) => { event.preventDefault(); setError(""); setStep((current) => current + 1); }} className="space-y-4">
      {step === 0 && <div className="space-y-4">
        {field("Administrator full name", "full_name", administrator.full_name, setAdministrator, { required: true, autoComplete: "name" })}
        {field("Email address", "email", administrator.email, setAdministrator, { type: "email", required: true, autoComplete: "email" })}
        {field("Phone number", "phone", administrator.phone, setAdministrator, { type: "tel", autoComplete: "tel" })}
        {field("Password (at least 12 characters)", "password", administrator.password, setAdministrator, { type: "password", required: true, minLength: 12, autoComplete: "new-password" })}
        {field("Confirm password", "confirm", administrator.confirm, setAdministrator, { type: "password", required: true, minLength: 12, autoComplete: "new-password" })}
      </div>}
      {step === 1 && <div className="grid gap-4 sm:grid-cols-2">
        {field("School name", "name", school.name, setSchool, { required: true })}
        {field("School type", "type", school.type, setSchool, { select: ["Nursery", "Primary", "Secondary", "Combined school", "Other"] })}
        {field("School email", "email", school.email, setSchool, { type: "email" })}
        {field("School phone", "phone", school.phone, setSchool, { type: "tel" })}
        {field("Address", "address", school.address, setSchool)}
        {field("State", "state", school.state, setSchool, { select: [{ value: "", label: "Select state" }, ...NIGERIAN_STATES] })}
        {field("Local government area", "lga", school.lga, setSchool)}
        {field("Website", "website", school.website, setSchool, { type: "url" })}
        {field("School motto", "motto", school.motto, setSchool)}
      </div>}
      {step === 2 && <div className="space-y-4">
        {field("Academic session", "session", academic.session, setAcademic, { required: true })}
        {field("Current term", "term", academic.term, setAcademic, { select: TERMS, required: true })}
        {field("Number of terms", "terms_per_year", academic.terms_per_year, setAcademic, { type: "number", required: true })}
        {field("Session start date", "start_date", academic.start_date, setAcademic, { type: "date" })}
        {field("Session end date", "end_date", academic.end_date, setAcademic, { type: "date" })}
        <div><Label>School levels offered</Label><div className="mt-2 flex flex-wrap gap-2">{["Nursery", "Primary", "Junior Secondary", "Senior Secondary"].map((level) => <button key={level} type="button" onClick={() => toggleLevel(level)} className={academic.levels.includes(level) ? "min-h-[34px] rounded-md border border-primary bg-primary/10 px-3 text-[12px] font-semibold text-primary" : "min-h-[34px] rounded-md border border-border bg-white px-3 text-[12px] text-slate-600"}>{level}</button>)}</div></div>
        <p className="rounded-md bg-primary/5 px-3 py-2 text-xs text-muted-foreground">Your administrator account, school, proprietor access, and first academic period will be created together. Email verification is required before sign-in.</p>
      </div>}
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button type="button" variant="outline" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0 || busy} className="gap-1.5"><ArrowLeft className="h-4 w-4" />Back</Button>
        {step < steps.length - 1 ? <Button type="submit" className="gap-1.5">Continue<ArrowRight className="h-4 w-4" /></Button> : <SubmitButton busy={busy} busyLabel="Submitting...">Create school</SubmitButton>}
      </div>
    </form>
    <p className="mt-6 text-center text-sm text-muted-foreground">Already registered? <AuthLink to="/login">Log in</AuthLink></p>
  </AuthLayout>;
}
