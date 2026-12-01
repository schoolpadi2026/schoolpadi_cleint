import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Save, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSchool } from "@/contexts/SchoolContext";
import { useSaveRecord } from "@/hooks/useResource";
import { FEE_CATEGORIES } from "@/lib/format";
import { createFinanceCategory, deactivateFinanceCategory, financeSettings, listFinanceCategories, saveFinanceSettings } from "@/lib/schoolService";
import { isApiAuth } from "@/lib/authApi";

export const Route = createFileRoute("/_authed/settings/fees")({
  component: FeeSettings,
});

function FeeSettings() {
  const { school, can, refresh } = useSchool();
  const apiMode = isApiAuth();
  const queryClient = useQueryClient();
  const save = useSaveRecord("school");
  const [note, setNote] = useState("");
  const [currency, setCurrency] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const editable = can("settings.edit");
  const config = useQuery({ queryKey: ["finance-settings", school?.id], queryFn: financeSettings, enabled: apiMode && Boolean(school?.id) });
  const categories = useQuery({ queryKey: ["finance-categories", school?.id], queryFn: listFinanceCategories, enabled: apiMode && Boolean(school?.id) });

  useEffect(() => {
    setNote(school?.fee_note || "");
  }, [school]);
  useEffect(() => { if (config.data) { setNote(config.data.fee_note || ""); setCurrency(config.data.currency || ""); } }, [config.data]);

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
              disabled={save.isPending || (apiMode && !/^[A-Z]{3}$/.test(currency))}
              onClick={async () => {
                try {
                  if (apiMode) await saveFinanceSettings({ currency, fee_note: note });
                  else await save.mutateAsync({ fee_note: note });
                  toast.success("Fee settings saved");
                  await queryClient.invalidateQueries({ queryKey: ["finance-settings", school?.id] });
                  await refresh();
                } catch (error) { toast.error(error?.message || "Could not save fee settings"); }
              }}
            >
              <Save className="h-3.5 w-3.5" /> Save
            </Button>
          ) : null}
        </div>

        <div className="mt-4">
          <Label className="text-[12px] font-medium text-slate-700">Finance currency</Label>
          <input className="mt-1.5 flex h-10 w-full max-w-xs rounded-md border border-input bg-white px-3 text-sm uppercase outline-none focus:ring-2 focus:ring-ring/30" value={apiMode ? currency : "NGN"} onChange={(event) => setCurrency(event.target.value.toUpperCase().slice(0, 3))} maxLength={3} placeholder="e.g. NGN" disabled={!editable || !apiMode} />
          {apiMode ? <p className="mt-1 text-[11px] text-muted-foreground">Enter the ISO 4217 currency code. It cannot change after finance records exist.</p> : null}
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
            {(apiMode ? (categories.data || []).filter((item) => item.status === "active") : FEE_CATEGORIES).map((category) => (
              <span
                key={typeof category === "string" ? category : category.id}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600"
              >
                {typeof category === "string" ? category : category.name}
                {apiMode && editable && !category.is_system ? <button type="button" aria-label={`Deactivate ${category.name}`} onClick={async () => { try { await deactivateFinanceCategory(category.id); await queryClient.invalidateQueries({ queryKey: ["finance-categories", school?.id] }); } catch (error) { toast.error(error?.message || "Could not deactivate category"); } }}><Trash2 className="h-3 w-3" /></button> : null}
              </span>
            ))}
          </div>
          {apiMode && editable ? <div className="mt-2 flex max-w-sm gap-2"><input className="h-9 flex-1 rounded-md border border-input bg-white px-3 text-sm" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="Add a category" maxLength={100} /><Button type="button" size="sm" variant="outline" disabled={!newCategory.trim()} onClick={async () => { try { await createFinanceCategory(newCategory.trim()); setNewCategory(""); await queryClient.invalidateQueries({ queryKey: ["finance-categories", school?.id] }); } catch (error) { toast.error(error?.message || "Could not create category"); } }}><Plus className="mr-1 h-3.5 w-3.5" /> Add</Button></div> : null}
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
