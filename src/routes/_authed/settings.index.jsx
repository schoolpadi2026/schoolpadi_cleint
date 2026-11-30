import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, RotateCcw, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSchool } from "@/contexts/SchoolContext";
import { useSaveRecord } from "@/hooks/useResource";
import { previewDemoFile, resetDemoData } from "@/lib/schoolService";
import { NIGERIAN_STATES } from "@/lib/format";

export const Route = createFileRoute("/_authed/settings/")({
  component: SchoolProfileSettings,
});

const TYPES = ["Nursery", "Primary", "Secondary", "Combined school", "Other"];

function SchoolProfileSettings() {
  const { school, can, refresh } = useSchool();
  const save = useSaveRecord("school");
  const [form, setForm] = useState({});
  const [uploading, setUploading] = useState(false);
  const editable = can("settings.edit");

  useEffect(() => {
    setForm({
      name: school?.name || "",
      type: school?.type || "Combined school",
      email: school?.email || "",
      phone: school?.phone || "",
      address: school?.address || "",
      state: school?.state || "",
      lga: school?.lga || "",
      website: school?.website || "",
      motto: school?.motto || "",
      logo_url: school?.logo_url || "",
      status: school?.status || "active",
    });
  }, [school]);

  const set = (key) => (event) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const logo_url = await previewDemoFile(file);
      setForm((prev) => ({ ...prev, logo_url }));
      toast.success("Logo preview added locally. Save to keep it in this browser.");
    } catch (error) {
      toast.error(error.message || "Could not preview the logo");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    await save.mutateAsync(form);
    toast.success("School profile updated");
    await refresh();
  };

  return (
    <div className="sp-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-[15px] font-bold text-slate-900">
            School profile
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Shown on report cards, statements and invitations.
          </p>
        </div>
        {editable ? (
          <Button
            size="sm"
            className="gap-1.5"
            onClick={handleSave}
            disabled={save.isPending}
          >
            <Save className="h-3.5 w-3.5" />{" "}
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-border bg-slate-50/60 p-3">
        <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-md bg-white ring-1 ring-border">
          {form.logo_url ? (
            <img
              src={form.logo_url}
              alt="School logo"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="font-heading text-[11px] font-bold text-slate-400">
              LOGO
            </span>
          )}
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-slate-800">
            School logo
          </p>
          <p className="text-[11px] text-muted-foreground">
            PNG or JPG, at least 200px wide.
          </p>
        </div>
        {editable ? (
          <label className="ml-auto inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-border bg-white px-3 text-[12px] font-semibold text-slate-700">
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {uploading ? "Uploading…" : "Upload"}
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={handleLogo}
              disabled={uploading}
            />
          </label>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[
          { key: "name", label: "School name" },
          { key: "email", label: "School email", type: "email" },
          { key: "phone", label: "Phone number", type: "tel" },
          { key: "website", label: "Website" },
          { key: "address", label: "Address" },
          { key: "lga", label: "Local government area" },
          { key: "motto", label: "Motto" },
        ].map((field) => (
          <div
            key={field.key}
            className={field.key === "address" ? "sm:col-span-2" : ""}
          >
            <Label className="text-[12px] font-medium text-slate-700">
              {field.label}
            </Label>
            <Input
              className="mt-1.5"
              type={field.type || "text"}
              value={form[field.key] || ""}
              onChange={set(field.key)}
              disabled={!editable}
            />
          </div>
        ))}
        <div>
          <Label className="text-[12px] font-medium text-slate-700">
            School type
          </Label>
          <select
            value={form.type || ""}
            onChange={set("type")}
            disabled={!editable}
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
            State
          </Label>
          <select
            value={form.state || ""}
            onChange={set("state")}
            disabled={!editable}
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
            Workspace status
          </Label>
          <select
            value={form.status || "active"}
            onChange={set("status")}
            disabled={!editable}
            className="mt-1.5 h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {!editable ? (
        <p className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-[11px] text-muted-foreground">
          Your role can view these settings but not change them.
        </p>
      ) : null}

      {editable ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div>
            <p className="text-[12px] font-semibold text-slate-800">Demonstration data</p>
            <p className="text-[11px] text-muted-foreground">Restore the original sample school records in this browser.</p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => {
            if (!window.confirm("Reset all SchoolPadi demo records in this browser?")) return;
            resetDemoData();
            toast.success("Demonstration data restored");
            window.location.reload();
          }}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
          </Button>
        </div>
      ) : null}
    </div>
  );
}
