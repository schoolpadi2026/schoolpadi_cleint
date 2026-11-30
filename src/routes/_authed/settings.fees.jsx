import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Save, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSchool } from "@/contexts/SchoolContext";
import { useSaveRecord } from "@/hooks/useResource";
import { FEE_CATEGORIES } from "@/lib/format";

export const Route = createFileRoute("/_authed/settings/fees")({
  component: FeeSettings,
});

function FeeSettings() {
  const { school, can, refresh } = useSchool();
  const save = useSaveRecord("school");
  const [note, setNote] = useState("");
  const editable = can("settings.edit");

  useEffect(() => {
    setNote(school?.fee_note || "");
  }, [school]);

  return (
    <div className="space-y-3">
      <div className="sp-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-[15px] font-bold text-slate-900">
              Fee settings
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Notes shown on fee statements, and the fee categories this school
              uses.
            </p>
          </div>
          {editable ? (
            <Button
              size="sm"
              className="gap-1.5"
              disabled={save.isPending}
              onClick={async () => {
                await save.mutateAsync({ fee_note: note });
                toast.success("Fee settings saved");
                await refresh();
              }}
            >
              <Save className="h-3.5 w-3.5" /> Save
            </Button>
          ) : null}
        </div>

        <div className="mt-4">
          <Label className="text-[12px] font-medium text-slate-700">
            Payment note for parents
          </Label>
          <Textarea
            className="mt-1.5"
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={!editable}
            placeholder="Payments are received at the school bursary, Monday to Friday, 8am to 3pm."
          />
        </div>

        <div className="mt-4">
          <Label className="text-[12px] font-medium text-slate-700">
            Fee categories in use
          </Label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FEE_CATEGORIES.map((category) => (
              <span
                key={category}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600"
              >
                {category}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-border bg-slate-50/60 px-3 py-2.5">
          <Wallet className="h-4 w-4 text-primary" />
          <p className="text-[12px] text-slate-700">
            Fee structures and student bills are managed on the Fees page.
          </p>
          <Button asChild variant="outline" size="sm" className="ml-auto">
            <Link to="/fees">Open fees</Link>
          </Button>
        </div>
      </div>

      <div className="sp-card p-4 sm:p-5">
        <h2 className="font-heading text-[15px] font-bold text-slate-900">
          Online payments
        </h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
          No payment gateway is connected to this workspace. Payments recorded
          at the school office appear on parent statements immediately.
          Connecting a gateway requires a separate approved integration and
          server-side verification of every payment.
        </p>
      </div>
    </div>
  );
}
