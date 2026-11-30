import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { ArrowLeft, ArrowRight, Building2, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSchool } from "@/contexts/SchoolContext";
import { registerSchool, previewDemoFile } from "@/lib/schoolService";
import { NIGERIAN_STATES, TERMS } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/register-school")({
  head: () => ({ meta: [{ title: "Register a school Â· SchoolPadi" }] }),
  component: RegisterSchoolPage,
});

const TYPES = ["Nursery", "Primary", "Secondary", "Combined school", "Other"];
const LEVELS = ["Nursery", "Primary", "Junior Secondary", "Senior Secondary"];
const STEPS = ["School information", "Proprietor", "Academic setup", "Review"];

function RegisterSchoolPage() {
  const { user, refresh, memberships, membershipConflict } = useSchool();
  const navigate = useNavigate();
  const submit = useDemoFn(registerSchool);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    type: "Combined school",
    email: "",
    phone: "",
    address: "",
    state: "",
    lga: "",
    website: "",
    motto: "",
    proprietor_phone: "",
    session: "2026/2027",
    term: "First Term",
    start_date: "",
    end_date: "",
    terms: 3,
    levels: ["Primary", "Junior Secondary"],
  });

  const set = (key) => (event) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const toggleLevel = (level) =>
    setForm((prev) => ({
      ...prev,
      levels: prev.levels.includes(level)
        ? prev.levels.filter((l) => l !== level)
        : [...prev.levels, level],
    }));

  const canContinue = () => {
    if (step === 0) return form.name.trim() && form.email.trim();
    if (step === 1) return Boolean(user?.email);
    if (step === 2) return form.session.trim() && form.levels.length > 0;
    return true;
  };

  const handleCreate = async () => {
    setSaving(true);
    try {
      await submit({
        data: {
          school: {
            name: form.name,
            type: form.type,
            email: form.email,
            phone: form.phone,
            address: form.address,
            state: form.state,
            lga: form.lga,
            website: form.website,
            motto: form.motto,
            logo_url: form.logo_url || "",
          },
          academic: {
            session: form.session,
            term: form.term,
            start_date: form.start_date,
            end_date: form.end_date,
            terms: Number(form.terms || 3),
            levels: form.levels,
          },
        },
      });
      await refresh();
      toast.success("School workspace created");
      navigate({ to: "/" });
    } catch (error) {
      toast.error(error?.message || "Could not create the school workspace");
    } finally {
      setSaving(false);
    }
  };

  const handleLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const logo_url = await previewDemoFile(file);
      setForm((prev) => ({ ...prev, logo_url }));
      toast.success("Logo preview added locally; it is not uploaded.");
    } catch (error) {
      toast.error(error.message || "Could not preview the logo");
    }
  };

  if (membershipConflict || memberships.some((membership) => membership.status === "active")) {
    return (
      <div role="alert" className="mx-auto max-w-2xl rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950">
        {membershipConflict
          ? "This account has conflicting school memberships. School registration is unavailable until the conflict is resolved."
          : "This account already belongs to a school. Each account can register or join one school."}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-md bg-primary text-primary-foreground">
          <Building2 className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-slate-900">
            Register a school
          </h1>
          <p className="text-[12px] text-muted-foreground">
            You become the School Proprietor of the new workspace. Your existing
            schools are unaffected.
          </p>
        </div>
      </div>

      <ol className="flex flex-wrap gap-2">
        {STEPS.map((label, index) => (
          <li
            key={label}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
              index === step
                ? "border-primary bg-primary/10 text-primary"
                : index < step
                  ? "border-primary/30 bg-white text-primary"
                  : "border-border bg-white text-slate-400",
            )}
          >
            <span className="grid h-4 w-4 place-items-center rounded-full bg-current/15 text-[9px]">
              {index < step ? <Check className="h-2.5 w-2.5" /> : index + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>

      <div className="sp-card p-4 sm:p-6">
        {step === 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label className="text-[12px] font-medium text-slate-700">
                School name *
              </Label>
              <Input
                className="mt-1.5"
                value={form.name}
                onChange={set("name")}
                placeholder="Greenfield International School"
              />
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                School type
              </Label>
              <select
                value={form.type}
                onChange={set("type")}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
              >
                {TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                School email *
              </Label>
              <Input
                className="mt-1.5"
                type="email"
                value={form.email}
                onChange={set("email")}
                placeholder="info@school.edu.ng"
              />
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Phone number
              </Label>
              <Input
                className="mt-1.5"
                value={form.phone}
                onChange={set("phone")}
                placeholder="0803 000 0000"
              />
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Website
              </Label>
              <Input
                className="mt-1.5"
                value={form.website}
                onChange={set("website")}
                placeholder="https://"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[12px] font-medium text-slate-700">
                Address
              </Label>
              <Input
                className="mt-1.5"
                value={form.address}
                onChange={set("address")}
                placeholder="12 Adeola Odeku Street, Victoria Island"
              />
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                State
              </Label>
              <select
                value={form.state}
                onChange={set("state")}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
              >
                <option value="">Select state</option>
                {NIGERIAN_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Local government area
              </Label>
              <Input
                className="mt-1.5"
                value={form.lga}
                onChange={set("lga")}
                placeholder="Eti-Osa"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[12px] font-medium text-slate-700">
                School motto
              </Label>
              <Input
                className="mt-1.5"
                value={form.motto}
                onChange={set("motto")}
                placeholder="Knowledge and integrity"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[12px] font-medium text-slate-700">
                School logo
              </Label>
              <label className="mt-1.5 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-dashed border-border bg-slate-50 px-3 text-[12px] text-slate-600">
                {form.logo_url ? "Logo added" : "Choose a file"}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={handleLogo}
                />
              </label>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-3">
            <p className="text-[12px] text-muted-foreground">
              You are signed in, so this account becomes the proprietor of the
              new school.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[12px] font-medium text-slate-700">
                  Full name
                </Label>
                <Input
                  className="mt-1.5"
                  value={user?.full_name || ""}
                  readOnly
                />
              </div>
              <div>
                <Label className="text-[12px] font-medium text-slate-700">
                  Email address
                </Label>
                <Input className="mt-1.5" value={user?.email || ""} readOnly />
              </div>
              <div>
                <Label className="text-[12px] font-medium text-slate-700">
                  Phone number
                </Label>
                <Input
                  className="mt-1.5"
                  value={form.proprietor_phone}
                  onChange={set("proprietor_phone")}
                  placeholder="0803 000 0000"
                />
              </div>
            </div>
            <p className="rounded-md bg-primary/5 px-3 py-2 text-[11px] text-slate-600">
              You will be able to invite administrators, teachers, accountants
              and registrars after the workspace is created.
            </p>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Academic session *
              </Label>
              <Input
                className="mt-1.5"
                value={form.session}
                onChange={set("session")}
                placeholder="2026/2027"
              />
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Current term
              </Label>
              <select
                value={form.term}
                onChange={set("term")}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
              >
                {TERMS.map((term) => (
                  <option key={term} value={term}>
                    {term}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Session start
              </Label>
              <Input
                type="date"
                className="mt-1.5"
                value={form.start_date}
                onChange={set("start_date")}
              />
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Session end
              </Label>
              <Input
                type="date"
                className="mt-1.5"
                value={form.end_date}
                onChange={set("end_date")}
              />
            </div>
            <div>
              <Label className="text-[12px] font-medium text-slate-700">
                Number of terms
              </Label>
              <Input
                type="number"
                className="mt-1.5"
                value={form.terms}
                onChange={set("terms")}
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[12px] font-medium text-slate-700">
                School levels offered
              </Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {LEVELS.map((level) => {
                  const active = form.levels.includes(level);
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => toggleLevel(level)}
                      className={
                        active
                          ? "min-h-[34px] rounded-md border border-primary bg-primary/10 px-3 text-[12px] font-semibold text-primary"
                          : "min-h-[34px] rounded-md border border-border bg-white px-3 text-[12px] font-medium text-slate-600"
                      }
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-3">
            <div className="rounded-md border border-border">
              {[
                ["School", form.name],
                ["Type", form.type],
                ["Email", form.email],
                ["Phone", form.phone],
                [
                  "Address",
                  [form.address, form.lga, form.state]
                    .filter(Boolean)
                    .join(", "),
                ],
                [
                  "Proprietor",
                  `${user?.full_name || ""} (${user?.email || ""})`,
                ],
                ["Session", `${form.session} Â· ${form.term}`],
                ["Levels", form.levels.join(", ")],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-start justify-between gap-4 border-b border-border px-3 py-2 last:border-0"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    {label}
                  </span>
                  <span className="text-right text-[12px] font-medium text-slate-800">
                    {value || "â€”"}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Creating the workspace sets up the seven default roles, your
              proprietor membership, and the first academic session.{" "}
              {memberships.length
                ? `You already belong to ${memberships.length} other school(s).`
                : ""}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {step < STEPS.length - 1 ? (
          <Button
            onClick={() => setStep((s) => s + 1)}
            disabled={!canContinue()}
            className="gap-1.5"
          >
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={handleCreate} disabled={saving} className="gap-1.5">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {saving ? "Creating workspaceâ€¦" : "Create school workspace"}
          </Button>
        )}
      </div>
    </div>
  );
}


