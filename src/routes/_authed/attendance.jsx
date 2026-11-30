import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2, Check, Save } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import AccessDenied from "@/components/shared/AccessDenied";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { useResource } from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import { saveAttendance } from "@/lib/schoolService";
import { fullName, todayISO, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/attendance")({
  head: () => ({ meta: [{ title: "Attendance Â· SchoolPadi" }] }),
  component: AttendancePage,
});

const STATUSES = [
  {
    value: "present",
    label: "Present",
    tone: "bg-emerald-600 text-white border-emerald-600",
  },
  {
    value: "absent",
    label: "Absent",
    tone: "bg-red-600 text-white border-red-600",
  },
  {
    value: "late",
    label: "Late",
    tone: "bg-amber-500 text-white border-amber-500",
  },
  {
    value: "excused",
    label: "Excused",
    tone: "bg-sky-600 text-white border-sky-600",
  },
];

function AttendancePage() {
  const { can, schoolId, user, academicContext } = useSchool();
  const periodConfigured = Boolean(academicContext?.session && academicContext?.term);
  const periodOpen = Boolean(academicContext?.isActive);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [marks, setMarks] = useState({});
  const queryClient = useQueryClient();
  const submit = useDemoFn(saveAttendance);

  const allowed = can("attendance.view");
  const classes = useResource("classes", { limit: 100, enabled: allowed });
  const students = useResource("students", {
    filter: { class_id: classId },
    limit: 200,
    enabled: allowed && Boolean(classId),
  });
  const existing = useResource("attendance", {
    filter: { class_id: classId, date },
    limit: 300,
    enabled: allowed && Boolean(classId && periodConfigured),
  });

  useEffect(() => {
    const map = {};
    for (const record of existing.items) map[record.student_id] = record.status;
    setMarks(map);
  }, [existing.items, classId, date]);

  const mutation = useMutation({
    mutationFn: (payload) => submit({ data: payload }),
    onSuccess: () => {
      toast.success("Attendance saved");
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
    },
    onError: (error) =>
      toast.error(error?.message || "Could not save attendance"),
  });

  const selectedClass = classes.items.find((c) => c.id === classId);
  const summary = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const student of students.items) {
      const status = marks[student.id] || "present";
      if (counts[status] !== undefined) counts[status] += 1;
    }
    return counts;
  }, [students.items, marks]);

  if (!allowed) return <AccessDenied module="attendance" />;

  const handleSave = () => {
    if (!periodConfigured) {
      toast.error("Configure an academic session and term before saving attendance.");
      return;
    }
    if (!periodOpen) {
      toast.error("This academic period is closed. Attendance cannot be changed.");
      return;
    }
    if (!classId) {
      toast.error("Choose a class first");
      return;
    }
    mutation.mutate({
      
      classId,
      className: selectedClass?.name || "",
      date,
      records: students.items.map((student) => ({
        student_id: student.id,
        student_name: fullName(student),
        status: marks[student.id] || "present",
      })),
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Academic management"
        title="Attendance"
        description="Mark the daily register for a class. One record per student per day."
        actions={
          can("attendance.create") && classId ? (
            <Button
              onClick={handleSave}
              disabled={mutation.isPending || !periodConfigured || !periodOpen}
              className="gap-1.5"
            >
              <Save className="h-4 w-4" />{" "}
              {mutation.isPending ? "Savingâ€¦" : "Save attendance"}
            </Button>
          ) : null
        }
      />

      <div className="sp-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <select
          value={classId}
          onChange={(event) => setClassId(event.target.value)}
          className="h-9 rounded-md border border-input bg-white px-2.5 text-[13px] outline-none focus:ring-2 focus:ring-ring/30"
        >
          <option value="">Select a class</option>
          {classes.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="h-9 rounded-md border border-input bg-white px-2.5 text-[13px] outline-none focus:ring-2 focus:ring-ring/30"
        />
        {classId ? (
          <div className="flex flex-wrap gap-1.5 sm:ml-auto">
            {STATUSES.map((status) => (
              <span
                key={status.value}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600"
              >
                {status.label}: {summary[status.value]}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="sp-card overflow-hidden">
        {!periodConfigured ? (
          <EmptyState title="No academic period configured" description="Configure an academic session and term in School Settings before marking attendance." />
        ) : !classId ? (
          <EmptyState
            icon={CalendarCheck2}
            title="Choose a class"
            description="Pick a class and date to open its daily register."
          />
        ) : students.isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-10 animate-pulse rounded bg-slate-100"
              />
            ))}
          </div>
        ) : !students.items.length ? (
          <EmptyState
            title="No students in this class"
            description="Assign students to this class from the Students page."
          />
        ) : (
          <div className="divide-y divide-border">
            <div className="flex items-center justify-between gap-3 bg-slate-50/70 px-4 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {selectedClass?.name} Â· {shortDate(date)}
              </p>
              {can("attendance.create") && periodOpen ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary"
                  onClick={() => {
                    const next = {};
                    students.items.forEach((s) => (next[s.id] = "present"));
                    setMarks(next);
                  }}
                >
                  <Check className="h-3.5 w-3.5" /> Mark all present
                </button>
              ) : null}
            </div>
            {students.items.map((student) => (
              <div
                key={student.id}
                className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-900">
                    {fullName(student)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {student.admission_no}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STATUSES.map((status) => {
                    const active =
                      (marks[student.id] || "present") === status.value;
                    return (
                      <button
                        key={status.value}
                        type="button"
                        disabled={!can("attendance.create") || !periodOpen}
                        onClick={() =>
                          setMarks((prev) => ({
                            ...prev,
                            [student.id]: status.value,
                          }))
                        }
                        className={cn(
                          "min-h-[32px] rounded-md border px-2.5 text-[11px] font-semibold transition-colors",
                          active
                            ? status.tone
                            : "border-border bg-white text-slate-500 hover:bg-slate-50",
                        )}
                      >
                        {status.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Saved by {user?.email || "you"}. Teachers can only open classes they are
        assigned to.
      </p>
    </div>
  );
}


