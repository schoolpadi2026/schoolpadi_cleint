import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Save } from "lucide-react";
import { toast } from "sonner";
import DataTable from "@/components/shared/DataTable";
import RecordDialog from "@/components/shared/RecordDialog";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSchool } from "@/contexts/SchoolContext";
import { useResource, useSaveRecord } from "@/hooks/useResource";
import { setAcademicSessionStatus, setAcademicTermStatus } from "@/lib/schoolService";
import { TERMS, shortDate } from "@/lib/format";

export const Route = createFileRoute("/_authed/settings/academic")({
  component: AcademicSettings,
});

const LEVEL_OPTIONS = [
  "Nursery",
  "Primary",
  "Junior Secondary",
  "Senior Secondary",
];

function AcademicSettings() {
  const { school, can, refresh } = useSchool();
  const saveSchool = useSaveRecord("school");
  const saveSession = useSaveRecord("sessions");
  const sessions = useResource("sessions", {
    sort: "-created_date",
    limit: 50,
  });
  const [form, setForm] = useState({});
  const [dialog, setDialog] = useState(null);
  const editable = can("settings.edit");

  useEffect(() => {
    setForm({
      current_session: school?.current_session || "",
      current_term: school?.current_term || "First Term",
      session_start: school?.session_start || "",
      session_end: school?.session_end || "",
      terms_per_year: school?.terms_per_year || 3,
      levels: school?.levels || [],
    });
  }, [school]);

  const toggleLevel = (level) => {
    setForm((prev) => {
      const levels = prev.levels || [];
      return {
        ...prev,
        levels: levels.includes(level)
          ? levels.filter((l) => l !== level)
          : [...levels, level],
      };
    });
  };

  const handleSave = async () => {
    await saveSchool.mutateAsync({
      ...form,
      terms_per_year: Number(form.terms_per_year || 3),
    });
    toast.success("Academic calendar updated");
    await refresh();
  };

  const updateSessionStatus = async (sessionId, status) => {
    try {
      setAcademicSessionStatus({ sessionId, status });
      await sessions.refetch();
      toast.success(status === "active" ? "Session opened" : "Session closed");
    } catch (error) { toast.error(error.message); }
  };

  const updateTermStatus = async (sessionId, term, status) => {
    try {
      setAcademicTermStatus({ sessionId, term, status });
      await sessions.refetch();
      toast.success(status === "active" ? `${term} opened` : `${term} closed`);
    } catch (error) { toast.error(error.message); }
  };

  return (
    <div className="space-y-3">
      <div className="sp-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-[15px] font-bold text-slate-900">
              Academic calendar
            </h2>
            <p className="text-[11px] text-muted-foreground">
              The selected academic period is shared across attendance,
              results, fees and reports. Open or close periods below.
            </p>
          </div>
          {editable ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={handleSave}
              disabled={saveSchool.isPending}
            >
              <Save className="h-3.5 w-3.5" /> Save
            </Button>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="text-[12px] font-medium text-slate-700">
              Current session
            </Label>
            <Input
              className="mt-1.5"
              value={form.current_session || ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, current_session: e.target.value }))
              }
              placeholder="2026/2027"
              disabled={!editable}
            />
          </div>
          <div>
            <Label className="text-[12px] font-medium text-slate-700">
              Current term
            </Label>
            <select
              value={form.current_term || ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, current_term: e.target.value }))
              }
              disabled={!editable}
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
              Session starts
            </Label>
            <Input
              type="date"
              className="mt-1.5"
              value={form.session_start || ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, session_start: e.target.value }))
              }
              disabled={!editable}
            />
          </div>
          <div>
            <Label className="text-[12px] font-medium text-slate-700">
              Session ends
            </Label>
            <Input
              type="date"
              className="mt-1.5"
              value={form.session_end || ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, session_end: e.target.value }))
              }
              disabled={!editable}
            />
          </div>
          <div>
            <Label className="text-[12px] font-medium text-slate-700">
              Terms per session
            </Label>
            <Input
              type="number"
              className="mt-1.5"
              value={form.terms_per_year || 3}
              onChange={(e) =>
                setForm((p) => ({ ...p, terms_per_year: e.target.value }))
              }
              disabled={!editable}
            />
          </div>
        </div>

        <div className="mt-4">
          <Label className="text-[12px] font-medium text-slate-700">
            School levels offered
          </Label>
          <div className="mt-2 flex flex-wrap gap-2">
            {LEVEL_OPTIONS.map((level) => {
              const active = (form.levels || []).includes(level);
              return (
                <button
                  key={level}
                  type="button"
                  disabled={!editable}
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

      <div className="sp-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="font-heading text-[15px] font-bold text-slate-900">
            Sessions
          </h2>
          {editable ? (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() =>
                setDialog({ terms: 3, current_term: "First Term" })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add session
            </Button>
          ) : null}
        </div>
        <DataTable
          columns={[
            {
              key: "name",
              label: "Session",
              render: (row) => (
                <span className="font-semibold text-slate-900">{row.name}</span>
              ),
            },
            {
              key: "start_date",
              label: "Starts",
              render: (row) => shortDate(row.start_date),
            },
            {
              key: "end_date",
              label: "Ends",
              render: (row) => shortDate(row.end_date),
            },
            {
              key: "current_term",
              label: "Term",
              render: (row) => row.current_term || school?.current_term || "—",
            },
            {
              key: "terms",
              label: "Term status",
              render: (row) => (
                <div className="flex min-w-[190px] flex-wrap gap-1.5">
                  {(Array.isArray(row.terms) ? row.terms : []).map((entry) => {
                    const term = typeof entry === "string" ? entry : entry.name;
                    const status = row.term_statuses?.[term]
                      || (row.status === "active" && term === (row.current_term || school?.current_term) ? "active" : "closed");
                    return (
                      <label key={term} className="flex items-center gap-1 rounded border border-border px-1.5 py-1 text-[10px]">
                        <span>{term}</span>
                        <select aria-label={`${term} status`} disabled={!editable} value={status} onChange={(event) => updateTermStatus(row.id, term, event.target.value)} className="bg-transparent font-semibold">
                          <option value="active">Open</option>
                          <option value="closed">Closed</option>
                        </select>
                      </label>
                    );
                  })}
                </div>
              ),
            },
            {
              key: "status",
              label: "Status",
              render: (row) => editable ? (
                <select aria-label={`${row.name} status`} value={row.status || "closed"} onChange={(event) => updateSessionStatus(row.id, event.target.value)} className="rounded-md border border-border bg-white px-2 py-1 text-xs">
                  <option value="active">Open</option>
                  <option value="closed">Closed</option>
                </select>
              ) : (
                <StatusBadge
                  status={row.status || "closed"}
                />
              ),
            },
          ]}
          rows={sessions.items}
          loading={sessions.isLoading}
          emptyTitle="No sessions recorded"
          emptyDescription="Add the academic session so reports and fees can be filtered by term."
        />
      </div>

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Add academic session"
        fields={[
          {
            name: "name",
            label: "Session name",
            required: true,
            placeholder: "2027/2028",
          },
          { name: "start_date", label: "Start date", type: "date" },
          { name: "end_date", label: "End date", type: "date" },
          { name: "terms", label: "Number of terms", type: "number" },
          {
            name: "current_term",
            label: "Opening term",
            type: "select",
            options: TERMS,
          },
        ]}
        initialValues={dialog}
        onSubmit={async (values) => {
          await saveSession.mutateAsync({
            ...values,
            terms: TERMS.slice(0, Math.max(1, Math.min(3, Number(values.terms || 3)))),
            current_term: values.current_term || TERMS[0],
            term_statuses: Object.fromEntries(TERMS.slice(0, Math.max(1, Math.min(3, Number(values.terms || 3)))).map((term) => [term, term === (values.current_term || TERMS[0]) ? "active" : "closed"])),
            status: "active",
          });
          toast.success("Session added");
        }}
        pending={saveSession.isPending}
      />
    </div>
  );
}
