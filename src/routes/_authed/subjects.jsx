import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Link2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import DataTable from "@/components/shared/DataTable";
import StatusBadge from "@/components/shared/StatusBadge";
import RecordDialog from "@/components/shared/RecordDialog";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import SearchInput from "@/components/shared/SearchInput";
import AccessDenied from "@/components/shared/AccessDenied";
import { Button } from "@/components/ui/button";
import {
  useResource,
  useSaveRecord,
  useDeleteRecord,
} from "@/hooks/useResource";
import useDebounced from "@/hooks/useDebounced";
import { useSchool } from "@/contexts/SchoolContext";

export const Route = createFileRoute("/_authed/subjects")({
  head: () => ({ meta: [{ title: "Subjects · SchoolPadi" }] }),
  component: SubjectsPage,
});

const SUBJECT_LEVELS = [
  "Nursery",
  "Primary",
  "Junior Secondary",
  "Senior Secondary",
  "All levels",
];

function SubjectsPage() {
  const { can, school } = useSchool();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);

  const allowed = can("subjects.view");
  const { items, isLoading } = useResource("subjects", {
    search: debouncedSearch,
    limit: 100,
    enabled: allowed,
  });
  const classes = useResource("classes", {
    limit: 100,
    enabled: can("classes.view"),
  });
  const assignments = useResource("classSubjects", {
    limit: 200,
    enabled: allowed,
  });
  const save = useSaveRecord("subjects");
  const saveAssignment = useSaveRecord("classSubjects");
  const removeAssignment = useDeleteRecord("classSubjects");
  const remove = useDeleteRecord("subjects");

  const assignmentCounts = useMemo(() => {
    const map = {};
    for (const row of assignments.items)
      map[row.subject_id] = (map[row.subject_id] || 0) + 1;
    return map;
  }, [assignments.items]);

  if (!allowed) return <AccessDenied module="subjects" />;

  const classOptions = classes.items.map((c) => ({
    value: c.id,
    label: c.name,
  }));

  const fields = [
    {
      name: "name",
      label: "Subject name",
      required: true,
      placeholder: "Mathematics",
    },
    { name: "code", label: "Subject code", placeholder: "MTH" },
    { name: "level", label: "Level", type: "select", options: SUBJECT_LEVELS },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["active", "archived"],
    },
  ];

  const handleSubmit = async (values) => {
    const payload = { ...values };
    if (dialog?.record?.id) payload.id = dialog.record.id;
    await save.mutateAsync(payload);
    toast.success("Subject saved");
  };

  const handleAssign = async (values) => {
    const subject = items.find((s) => s.id === values.subject_id);
    await saveAssignment.mutateAsync({
      class_id: values.class_id,
      class_name:
        classOptions.find((c) => c.value === values.class_id)?.label || "",
      subject_id: values.subject_id,
      subject_name: subject?.name || "",
      teacher_name: values.teacher_name || "",
      teacher_email: values.teacher_email || "",
      session: school?.current_session || "",
    });
    toast.success("Subject assigned to class");
  };

  const columns = [
    {
      key: "name",
      label: "Subject",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.code || "No code"}
          </p>
        </div>
      ),
    },
    {
      key: "level",
      label: "Level",
      render: (row) => row.level || "All levels",
    },
    {
      key: "classes",
      label: "Classes",
      render: (row) => assignmentCounts[row.id] || 0,
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "active"} />,
    },
    {
      key: "actions",
      label: "",
      className: "text-right",
      cellClassName: "text-right",
      render: (row) => (
        <div className="flex justify-end gap-1">
          {can("subjects.create") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Assign to class"
              onClick={() => setAssigning({ subject_id: row.id })}
            >
              <Link2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("subjects.edit") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDialog({ mode: "edit", record: row })}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("subjects.delete") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-red-600"
              onClick={() => setToDelete(row)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Academic management"
        title="Subjects"
        description="The subject catalogue, and which classes and teachers each subject is assigned to."
        actions={
          can("subjects.create") ? (
            <Button
              onClick={() =>
                setDialog({
                  mode: "create",
                  record: { status: "active", level: "All levels" },
                })
              }
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" /> New subject
            </Button>
          ) : null
        }
      />

      <div className="sp-card overflow-hidden">
        <div className="border-b border-border p-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search subjects"
            className="sm:max-w-xs"
          />
        </div>
        <DataTable
          columns={columns}
          rows={items}
          loading={isLoading}
          emptyTitle="No subjects yet"
          emptyDescription="Add the subjects this school teaches, then assign them to classes and teachers."
        />
      </div>

      <div className="sp-card overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-heading text-[15px] font-bold text-slate-900">
            Class subject assignments
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Teachers only see results and attendance for classes they are
            assigned to.
          </p>
        </div>
        <DataTable
          columns={[
            { key: "class_name", label: "Class" },
            { key: "subject_name", label: "Subject" },
            {
              key: "teacher_name",
              label: "Teacher",
              render: (row) => row.teacher_name || "Not assigned",
            },
            {
              key: "actions",
              label: "",
              className: "text-right",
              cellClassName: "text-right",
              render: (row) =>
                can("subjects.delete") ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-600"
                    onClick={() => removeAssignment.mutateAsync(row.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null,
            },
          ]}
          rows={assignments.items}
          loading={assignments.isLoading}
          emptyTitle="No assignments yet"
          emptyDescription="Use the link icon on a subject to assign it to a class and teacher."
        />
      </div>

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit subject" : "New subject"}
        fields={fields}
        initialValues={dialog?.record}
        onSubmit={handleSubmit}
        pending={save.isPending}
      />

      <RecordDialog
        open={Boolean(assigning)}
        onOpenChange={(open) => !open && setAssigning(null)}
        title="Assign subject to a class"
        description="A teacher assigned here can record attendance and results for this class and subject."
        fields={[
          {
            name: "subject_id",
            label: "Subject",
            type: "select",
            required: true,
            options: items.map((s) => ({ value: s.id, label: s.name })),
          },
          {
            name: "class_id",
            label: "Class",
            type: "select",
            required: true,
            options: classOptions,
          },
          { name: "teacher_name", label: "Teacher name" },
          { name: "teacher_email", label: "Teacher email", type: "email" },
        ]}
        initialValues={assigning}
        onSubmit={handleAssign}
        pending={saveAssignment.isPending}
        submitLabel="Assign"
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.name || "subject"}?`}
        description="Remove the subject from its classes first. Subjects with assignments cannot be deleted."
        confirmLabel="Delete subject"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}
