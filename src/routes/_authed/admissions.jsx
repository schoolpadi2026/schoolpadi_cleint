import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus, Trash2, XCircle } from "lucide-react";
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
import { convertAdmission } from "@/lib/schoolService";
import { shortDate, todayISO, GENDERS } from "@/lib/format";

export const Route = createFileRoute("/_authed/admissions")({
  head: () => ({ meta: [{ title: "Admissions Â· SchoolPadi" }] }),
  component: AdmissionsPage,
});

function AdmissionsPage() {
  const { can, school, schoolId } = useSchool();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState(null);
  const [approving, setApproving] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);
  const queryClient = useQueryClient();
  const convert = useDemoFn(convertAdmission);

  const allowed = can("admissions.view");
  const filter = useMemo(() => (status ? { status } : {}), [status]);
  const { items, isLoading } = useResource("admissions", {
    search: debouncedSearch,
    filter,
    limit: 100,
    enabled: allowed,
  });
  const classes = useResource("classes", {
    limit: 100,
    enabled: can("classes.view"),
  });
  const save = useSaveRecord("admissions");
  const remove = useDeleteRecord("admissions");

  if (!allowed) return <AccessDenied module="admissions" />;

  const classOptions = classes.items.map((c) => ({
    value: c.id,
    label: c.name,
  }));
  const counts = {
    total: items.length,
    pending: items.filter((i) => i.status === "pending").length,
    approved: items.filter((i) => i.status === "approved").length,
    rejected: items.filter((i) => i.status === "rejected").length,
  };

  const fields = [
    {
      name: "applicant_name",
      label: "Applicant full name",
      required: true,
      span: "full",
    },
    { name: "date_of_birth", label: "Date of birth", type: "date" },
    { name: "gender", label: "Gender", type: "select", options: GENDERS },
    {
      name: "class_id",
      label: "Intended class",
      type: "select",
      options: classOptions,
    },
    { name: "previous_school", label: "Previous school" },
    { name: "guardian_name", label: "Parent / guardian name" },
    { name: "guardian_phone", label: "Guardian phone" },
    { name: "guardian_email", label: "Guardian email", type: "email" },
    { name: "application_date", label: "Application date", type: "date" },
    { name: "notes", label: "Notes", type: "textarea", span: "full" },
    { name: "address", label: "Home address", type: "textarea", span: "full" },
  ];

  const handleSubmit = async (values) => {
    const payload = {
      ...values,
      class_name:
        classOptions.find((c) => c.value === values.class_id)?.label || "",
      status: values.status || "pending",
      application_date: values.application_date || todayISO(),
    };
    if (dialog?.record?.id) payload.id = dialog.record.id;
    await save.mutateAsync(payload);
    toast.success("Application saved");
  };

  const handleApprove = async (values) => {
    await convert.mutateAsync({
      
      admissionId: approving.id,
      classId: values.class_id || approving.class_id,
      className:
        classOptions.find((c) => c.value === values.class_id)?.label ||
        approving.class_name,
      admissionNo: values.admission_no,
    });
    toast.success("Applicant enrolled as a student");
    queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
    setApproving(null);
  };

  const columns = [
    {
      key: "applicant_name",
      label: "Applicant",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.applicant_name}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.guardian_name || "No guardian recorded"}
          </p>
        </div>
      ),
    },
    {
      key: "class_name",
      label: "Intended class",
      render: (row) => row.class_name || "â€”",
    },
    {
      key: "guardian_phone",
      label: "Guardian phone",
      render: (row) => row.guardian_phone || "â€”",
    },
    {
      key: "application_date",
      label: "Applied",
      render: (row) => shortDate(row.application_date),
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
          {row.status === "pending" && can("admissions.approve") ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1 text-[11px]"
                onClick={() => setApproving(row)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 gap-1 text-[11px] text-red-600"
                onClick={() =>
                  save.mutateAsync({ id: row.id, status: "rejected" })
                }
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </Button>
            </>
          ) : row.student_id ? (
            <span className="text-[11px] text-muted-foreground">Enrolled</span>
          ) : null}
          {can("admissions.delete") ? (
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
        eyebrow="School administration"
        title="Admissions"
        description="Review applications, approve them and enrol applicants as students."
        actions={
          can("admissions.create") ? (
            <Button
              onClick={() =>
                setDialog({
                  mode: "create",
                  record: { application_date: todayISO() },
                })
              }
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" /> New application
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Applications", value: counts.total },
          { label: "Pending review", value: counts.pending },
          { label: "Approved", value: counts.approved },
          { label: "Rejected", value: counts.rejected },
        ].map((stat) => (
          <div key={stat.label} className="sp-card p-4">
            <p className="sp-eyebrow">{stat.label}</p>
            <p className="mt-1 font-heading text-xl font-bold text-slate-900">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="sp-card overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search applicant or guardian"
            className="sm:max-w-xs"
          />
          <div className="sm:ml-auto">
            <FilterSelect
              value={status}
              onChange={setStatus}
              options={["pending", "approved", "rejected"]}
              placeholder="All statuses"
            />
          </div>
        </div>
        <DataTable
          columns={columns}
          rows={items}
          loading={isLoading}
          emptyTitle="No applications"
          emptyDescription="Record a new application to start the admissions workflow."
        />
      </div>

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit application" : "New application"}
        fields={fields}
        initialValues={dialog?.record}
        onSubmit={handleSubmit}
        pending={save.isPending}
        submitLabel="Save application"
      />

      <RecordDialog
        open={Boolean(approving)}
        onOpenChange={(open) => !open && setApproving(null)}
        title="Approve and enrol"
        description={`${approving?.applicant_name || "Applicant"} will be created as an active student. Leave the admission number blank to generate one.`}
        fields={[
          {
            name: "class_id",
            label: "Class",
            type: "select",
            options: classOptions,
            required: true,
          },
          { name: "admission_no", label: "Admission number" },
        ]}
        initialValues={{ class_id: approving?.class_id }}
        onSubmit={handleApprove}
        submitLabel="Enrol student"
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete this application?"
        description="The application record will be removed. Enrolled students are not affected."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />

      <p className="text-[11px] text-muted-foreground">
        Applications belong to {school?.name || "this school"} only. Approved
        applicants become students in the class you choose; bulk CSV import is
        not enabled in this workspace yet.
      </p>
    </div>
  );
}


