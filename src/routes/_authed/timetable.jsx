import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Printer, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import RecordDialog from "@/components/shared/RecordDialog";
import EmptyState from "@/components/shared/EmptyState";
import AccessDenied from "@/components/shared/AccessDenied";
import { Button } from "@/components/ui/button";
import {
  useResource,
  useSaveRecord,
  useDeleteRecord,
} from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import { DAYS } from "@/lib/format";

export const Route = createFileRoute("/_authed/timetable")({
  head: () => ({ meta: [{ title: "Timetable · SchoolPadi" }] }),
  component: TimetablePage,
});

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

function TimetablePage() {
  const { can, school } = useSchool();
  const [classId, setClassId] = useState("");
  const [dialog, setDialog] = useState(null);

  const allowed = can("timetable.view");
  const classes = useResource("classes", { limit: 100, enabled: allowed });
  const entries = useResource("timetable", {
    filter: classId ? { class_id: classId } : {},
    limit: 200,
    enabled: allowed && Boolean(classId),
  });
  const allEntries = useResource("timetable", { limit: 500, enabled: allowed });
  const subjects = useResource("classSubjects", {
    filter: classId ? { class_id: classId } : {},
    limit: 200,
    enabled: allowed && Boolean(classId),
  });
  const save = useSaveRecord("timetable");
  const remove = useDeleteRecord("timetable");

  const selectedClass = classes.items.find((c) => c.id === classId);
  const subjectOptions = subjects.items.map((s) => ({
    value: s.subject_id,
    label: s.subject_name,
  }));

  const byDay = useMemo(() => {
    const map = {};
    for (const day of DAYS) map[day] = [];
    for (const entry of entries.items) {
      if (!map[entry.day]) map[entry.day] = [];
      map[entry.day].push(entry);
    }
    for (const day of Object.keys(map))
      map[day].sort((a, b) =>
        String(a.start_time).localeCompare(String(b.start_time)),
      );
    return map;
  }, [entries.items]);

  if (!allowed) return <AccessDenied module="the timetable" />;

  const handleSubmit = async (values) => {
    if (!classId) {
      toast.error("Choose a class first");
      return;
    }
    if (values.start_time >= values.end_time) {
      toast.error("The end time must be after the start time");
      return;
    }
    const sameDay = allEntries.items.filter(
      (entry) => entry.day === values.day,
    );
    const classClash = sameDay.find(
      (entry) =>
        entry.class_id === classId &&
        overlaps(
          values.start_time,
          values.end_time,
          entry.start_time,
          entry.end_time,
        ),
    );
    if (classClash) {
      toast.error(
        `${selectedClass?.name} already has ${classClash.subject_name} at that time`,
      );
      return;
    }
    if (values.teacher_email) {
      const teacherClash = sameDay.find(
        (entry) =>
          entry.teacher_email === values.teacher_email &&
          overlaps(
            values.start_time,
            values.end_time,
            entry.start_time,
            entry.end_time,
          ),
      );
      if (teacherClash) {
        toast.error(
          "That teacher is already teaching another class at that time",
        );
        return;
      }
    }
    const subject = subjects.items.find(
      (s) => s.subject_id === values.subject_id,
    );
    await save.mutateAsync({
      class_id: classId,
      class_name: selectedClass?.name || "",
      subject_id: values.subject_id,
      subject_name: subject?.subject_name || "",
      teacher_email: values.teacher_email || subject?.teacher_email || "",
      teacher_name: values.teacher_name || subject?.teacher_name || "",
      day: values.day,
      start_time: values.start_time,
      end_time: values.end_time,
      session: school?.current_session || "",
      term: school?.current_term || "",
    });
    toast.success("Timetable entry added");
  };

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <PageHeader
          eyebrow="Academic management"
          title="Timetable"
          description="Class schedules for the current term. Conflicts for the class or the teacher are blocked."
          actions={
            <div className="flex flex-wrap gap-2">
              {classId ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => window.print()}
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
              ) : null}
              {can("timetable.create") && classId ? (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    setDialog({
                      day: "Monday",
                      start_time: "08:00",
                      end_time: "08:45",
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add period
                </Button>
              ) : null}
            </div>
          }
        />

        <div className="sp-card p-3">
          <select
            value={classId}
            onChange={(event) => setClassId(event.target.value)}
            className="h-9 w-full rounded-md border border-input bg-white px-2.5 text-[13px] sm:max-w-xs"
          >
            <option value="">Select a class</option>
            {classes.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!classId ? (
        <div className="sp-card">
          <EmptyState
            title="Choose a class"
            description="Select a class to see and edit its weekly timetable."
          />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {DAYS.map((day) => (
            <div key={day} className="sp-card overflow-hidden">
              <div className="border-b border-border bg-slate-50/70 px-3 py-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  {day}
                </p>
              </div>
              <div className="space-y-1.5 p-2">
                {!byDay[day]?.length ? (
                  <p className="px-1 py-3 text-[11px] text-muted-foreground">
                    No periods
                  </p>
                ) : (
                  byDay[day].map((entry) => (
                    <div
                      key={entry.id}
                      className="group rounded-md border border-border bg-white px-2.5 py-2"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <p className="text-[11px] font-semibold text-primary">
                          {entry.start_time}–{entry.end_time}
                        </p>
                        {can("timetable.delete") ? (
                          <button
                            type="button"
                            className="no-print text-slate-300 opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100"
                            onClick={() => remove.mutateAsync(entry.id)}
                            aria-label="Remove period"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[12px] font-semibold leading-snug text-slate-900">
                        {entry.subject_name}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {entry.teacher_name || "Teacher not set"}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Add a timetable period"
        fields={[
          {
            name: "day",
            label: "Day",
            type: "select",
            required: true,
            options: DAYS,
          },
          {
            name: "subject_id",
            label: "Subject",
            type: "select",
            required: true,
            options: subjectOptions,
          },
          {
            name: "start_time",
            label: "Start time",
            type: "time",
            required: true,
          },
          { name: "end_time", label: "End time", type: "time", required: true },
          { name: "teacher_name", label: "Teacher name" },
          { name: "teacher_email", label: "Teacher email", type: "email" },
        ]}
        initialValues={dialog}
        onSubmit={handleSubmit}
        pending={save.isPending}
        submitLabel="Add period"
      />
    </div>
  );
}
