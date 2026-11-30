import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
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

export const Route = createFileRoute("/_authed/classes")({
  head: () => ({ meta: [{ title: "Classes · SchoolPadi" }] }),
  component: ClassesPage,
});

const LEVELS = ["Nursery", "Primary", "Junior Secondary", "Senior Secondary"];

function ClassesPage() {
  const { can, school } = useSchool();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);

  const allowed = can("classes.view");
  const { items, isLoading } = useResource("classes", {
    search: debouncedSearch,
    limit: 100,
    enabled: allowed,
  });
  const students = useResource("students", {
    limit: 500,
    enabled: can("students.view"),
  });
  const save = useSaveRecord("classes");
  const remove = useDeleteRecord("classes");

  const counts = useMemo(() => {
    const map = {};
    for (const student of students.items) {
      if (student.class_id)
        map[student.class_id] = (map[student.class_id] || 0) + 1;
    }
    return map;
  }, [students.items]);

  if (!allowed) return <AccessDenied module="classes" />;

  const fields = [
    {
      name: "name",
      label: "Class name",
      required: true,
      placeholder: "JSS 1A",
    },
    { name: "level", label: "Level", type: "select", options: LEVELS },
    { name: "arm", label: "Arm", placeholder: "A" },
    { name: "capacity", label: "Capacity", type: "number" },
    { name: "class_teacher_name", label: "Class teacher" },
    {
      name: "class_teacher_email",
      label: "Class teacher email",
      type: "email",
    },
    { name: "session", label: "Session" },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["active", "archived"],
    },
  ];

  const handleSubmit = async (values) => {
    const payload = {
      ...values,
      capacity: Number(values.capacity || 0),
      session: values.session || school?.current_session || "",
    };
    if (dialog?.record?.id) payload.id = dialog.record.id;
    await save.mutateAsync(payload);
    toast.success("Class saved");
  };

  const columns = [
    {
      key: "name",
      label: "Class",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.level || "—"}
            {row.arm ? ` · Arm ${row.arm}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "class_teacher_name",
      label: "Class teacher",
      render: (row) => row.class_teacher_name || "Not assigned",
    },
    {
      key: "students",
      label: "Students",
      render: (row) => (
        <span className="font-semibold text-slate-900">
          {counts[row.id] || 0}
          {row.capacity ? (
            <span className="font-normal text-muted-foreground">
              {" "}
              / {row.capacity}
            </span>
          ) : null}
        </span>
      ),
    },
    { key: "session", label: "Session", render: (row) => row.session || "—" },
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
          {can("classes.edit") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDialog({ mode: "edit", record: row })}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("classes.delete") ? (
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
        title="Classes"
        description="Class arms, levels, capacities and class teachers for this session."
        actions={
          can("classes.create") ? (
            <Button
              onClick={() =>
                setDialog({
                  mode: "create",
                  record: {
                    status: "active",
                    session: school?.current_session || "",
                  },
                })
              }
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" /> New class
            </Button>
          ) : null
        }
      />

      <div className="sp-card overflow-hidden">
        <div className="border-b border-border p-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search classes"
            className="sm:max-w-xs"
          />
        </div>
        <DataTable
          columns={columns}
          rows={items}
          loading={isLoading}
          emptyTitle="No classes yet"
          emptyDescription="Create your class arms (for example JSS 1A, Primary 4B) before enrolling students."
        />
      </div>

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit class" : "New class"}
        fields={fields}
        initialValues={dialog?.record}
        onSubmit={handleSubmit}
        pending={save.isPending}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.name || "class"}?`}
        description="Classes with students cannot be deleted. Move those students to another class first."
        confirmLabel="Delete class"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}
