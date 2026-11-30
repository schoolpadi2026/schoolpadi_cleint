import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import DataTable from "@/components/shared/DataTable";
import StatusBadge from "@/components/shared/StatusBadge";
import RecordDialog from "@/components/shared/RecordDialog";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import SearchInput from "@/components/shared/SearchInput";
import FilterSelect from "@/components/shared/FilterSelect";
import AccessDenied from "@/components/shared/AccessDenied";
import { Button } from "@/components/ui/button";
import {
  useResource,
  useSaveRecord,
  useDeleteRecord,
} from "@/hooks/useResource";
import useDebounced from "@/hooks/useDebounced";
import { useSchool } from "@/contexts/SchoolContext";
import { fullName, shortDate, todayISO, GENDERS } from "@/lib/format";

export const Route = createFileRoute("/_authed/students/")({
  head: () => ({ meta: [{ title: "Students · SchoolPadi" }] }),
  component: StudentsPage,
});

function StudentsPage() {
  const { can, school } = useSchool();
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [status, setStatus] = useState("");
  const [limit, setLimit] = useState(50);
  const [dialog, setDialog] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);

  const allowed = can("students.view");
  const filter = useMemo(
    () => ({
      ...(classId ? { class_id: classId } : {}),
      ...(status ? { status } : {}),
    }),
    [classId, status],
  );

  const { items, isLoading, hasMore } = useResource("students", {
    search: debouncedSearch,
    filter,
    limit,
    enabled: allowed,
  });
  const classes = useResource("classes", {
    limit: 100,
    enabled: can("classes.view"),
  });
  const save = useSaveRecord("students");
  const remove = useDeleteRecord("students");

  if (!allowed) return <AccessDenied module="the student directory" />;

  const classOptions = classes.items.map((c) => ({
    value: c.id,
    label: c.name,
  }));

  const fields = [
    { name: "first_name", label: "First name", required: true },
    { name: "last_name", label: "Last name", required: true },
    { name: "middle_name", label: "Middle name" },
    { name: "gender", label: "Gender", type: "select", options: GENDERS },
    { name: "date_of_birth", label: "Date of birth", type: "date" },
    { name: "class_id", label: "Class", type: "select", options: classOptions },
    { name: "admission_date", label: "Admission date", type: "date" },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["active", "graduated", "withdrawn", "suspended"],
    },
    { name: "parent_name", label: "Parent / guardian name" },
    { name: "parent_phone", label: "Parent phone" },
    { name: "parent_email", label: "Parent email", type: "email" },
    { name: "emergency_contact", label: "Emergency contact" },
    { name: "address", label: "Home address", type: "textarea", span: "full" },
  ];

  const openCreate = () =>
    setDialog({
      mode: "create",
      record: {
        status: "active",
        admission_date: todayISO(),
        session: school?.current_session || "",
      },
    });

  const handleSubmit = async (values) => {
    const payload = {
      ...values,
      class_name:
        classOptions.find((c) => c.value === values.class_id)?.label || "",
      session: values.session || school?.current_session || "",
    };
    if (dialog?.record?.id) payload.id = dialog.record.id;
    await save.mutateAsync(payload);
    toast.success(dialog?.record?.id ? "Student updated" : "Student added");
  };

  const columns = [
    {
      key: "name",
      label: "Student",
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 font-heading text-[11px] font-bold text-primary">
            {(row.first_name?.[0] || "") + (row.last_name?.[0] || "")}
          </span>
          <div className="min-w-0">
            <Link
              to="/students/$studentId"
              params={{ studentId: row.id }}
              className="block truncate font-semibold text-slate-900 hover:text-primary"
            >
              {fullName(row)}
            </Link>
            <span className="block text-[11px] text-muted-foreground">
              {row.admission_no || "No admission number"}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "class_name",
      label: "Class",
      render: (row) => row.class_name || "—",
    },
    { key: "gender", label: "Gender" },
    {
      key: "parent",
      label: "Parent / guardian",
      render: (row) => (
        <div>
          <p className="text-[12px] font-medium text-slate-800">
            {row.parent_name || "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {row.parent_phone || ""}
          </p>
        </div>
      ),
    },
    {
      key: "admission_date",
      label: "Admitted",
      render: (row) => shortDate(row.admission_date),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "",
      className: "text-right",
      cellClassName: "text-right",
      render: (row) => (
        <div className="flex justify-end gap-1">
          {can("students.edit") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDialog({ mode: "edit", record: row })}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("students.delete") ? (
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
        eyebrow="Student management"
        title="Students"
        description="Every enrolled student in this school, with class placement and guardian contacts."
        actions={
          can("students.create") ? (
            <Button onClick={openCreate} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add student
            </Button>
          ) : null
        }
      />

      <div className="sp-card overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search name or admission number"
            className="sm:max-w-xs"
          />
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <FilterSelect
              value={classId}
              onChange={setClassId}
              options={classOptions}
              placeholder="All classes"
            />
            <FilterSelect
              value={status}
              onChange={setStatus}
              options={["active", "graduated", "withdrawn", "suspended"]}
              placeholder="All statuses"
            />
          </div>
        </div>
        <DataTable
          columns={columns}
          rows={items}
          loading={isLoading}
          emptyTitle="No students yet"
          emptyDescription="Add your first student, or approve an admission application to enrol one."
          emptyAction={
            can("students.create") ? (
              <Button onClick={openCreate} className="gap-1.5">
                <Plus className="h-4 w-4" /> Add student
              </Button>
            ) : null
          }
        />
        {hasMore ? (
          <div className="border-t border-border p-3 text-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLimit((n) => n + 50)}
            >
              Load more students
            </Button>
          </div>
        ) : null}
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Users className="h-3.5 w-3.5" /> Showing {items.length} student
        {items.length === 1 ? "" : "s"} in this school only.
      </p>

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit student" : "Add student"}
        description="Admission numbers are generated automatically when left blank."
        fields={fields}
        initialValues={dialog?.record}
        onSubmit={handleSubmit}
        pending={save.isPending}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Remove ${toDelete ? fullName(toDelete) : "student"}?`}
        description="This deletes the student record. Attendance, results and fee history stay in the database."
        confirmLabel="Delete student"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}
