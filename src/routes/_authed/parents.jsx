import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, MailPlus, Pencil, Plus, Trash2 } from "lucide-react";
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
import { inviteMember } from "@/lib/schoolService";
import { RELATIONSHIPS, fullName } from "@/lib/format";

export const Route = createFileRoute("/_authed/parents")({
  head: () => ({ meta: [{ title: "Parents Â· SchoolPadi" }] }),
  component: ParentsPage,
});

function ParentsPage() {
  const { can, schoolId } = useSchool();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(null);
  const [linking, setLinking] = useState(null);
  const [inviting, setInviting] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);
  const queryClient = useQueryClient();
  const invite = useDemoFn(inviteMember);

  const allowed = can("parents.view");
  const { items, isLoading } = useResource("parents", {
    search: debouncedSearch,
    limit: 100,
    enabled: allowed,
  });
  const links = useResource("parentStudents", { limit: 500, enabled: allowed });
  const students = useResource("students", {
    limit: 500,
    enabled: can("students.view"),
  });
  const save = useSaveRecord("parents");
  const saveLink = useSaveRecord("parentStudents");
  const removeLink = useDeleteRecord("parentStudents");
  const remove = useDeleteRecord("parents");

  const inviteMutation = useMutation({
    mutationFn: (values) =>
      invite({
        data: {
          
          kind: "parent",
          roleKey: "parent",
          ...values,
        },
      }),
    onSuccess: (result) => {
      toast.success(
        result.emailSent
          ? "Parent invitation sent by email"
          : "Parent invitation created. Email delivery is not configured.",
      );
      setInviting(null);
    },
    onError: (error) =>
      toast.error(error?.message || "Could not create the invitation"),
  });

  const childrenByParent = useMemo(() => {
    const map = {};
    for (const link of links.items) {
      map[link.parent_id] = map[link.parent_id] || [];
      map[link.parent_id].push(link);
    }
    return map;
  }, [links.items]);

  if (!allowed) return <AccessDenied module="parent records" />;

  const studentOptions = students.items.map((s) => ({
    value: s.id,
    label: `${fullName(s)} Â· ${s.class_name || "No class"}`,
  }));

  const fields = [
    { name: "full_name", label: "Full name", required: true },
    { name: "email", label: "Email address", type: "email" },
    { name: "phone", label: "Phone number" },
    { name: "occupation", label: "Occupation" },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["active", "inactive"],
    },
    { name: "address", label: "Address", type: "textarea", span: "full" },
  ];

  const handleSubmit = async (values) => {
    const payload = { ...values };
    if (dialog?.record?.id) payload.id = dialog.record.id;
    await save.mutateAsync(payload);
    toast.success("Parent saved");
  };

  const handleLink = async (values) => {
    const parent = items.find((p) => p.id === linking.parent_id);
    const student = students.items.find((s) => s.id === values.student_id);
    if (!parent || !student) return;
    await saveLink.mutateAsync({
      parent_id: parent.id,
      parent_email: parent.email || "",
      student_id: student.id,
      student_name: fullName(student),
      relationship: values.relationship || "Guardian",
      is_primary: true,
    });
    toast.success(`${fullName(student)} linked to ${parent.full_name}`);
  };

  const columns = [
    {
      key: "full_name",
      label: "Parent / guardian",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.full_name}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.email || "No email"}
          </p>
        </div>
      ),
    },
    { key: "phone", label: "Phone", render: (row) => row.phone || "â€”" },
    {
      key: "children",
      label: "Linked children",
      render: (row) => {
        const kids = childrenByParent[row.id] || [];
        return kids.length ? (
          <span className="text-[12px] text-slate-700">
            {kids.map((k) => k.student_name).join(", ")}
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">None linked</span>
        );
      },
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
          {can("parents.edit") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Link a child"
              onClick={() => setLinking({ parent_id: row.id })}
            >
              <Link2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("parents.create") && row.email ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Give login access"
              onClick={() =>
                setInviting({
                  email: row.email,
                  fullName: row.full_name,
                  phone: row.phone,
                })
              }
            >
              <MailPlus className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("parents.edit") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDialog({ mode: "edit", record: row })}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("parents.delete") ? (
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
        eyebrow="People management"
        title="Parents & guardians"
        description="Parent records and the children each one is linked to. Parents sign in through the same SchoolPadi login."
        actions={
          can("parents.create") ? (
            <Button
              onClick={() =>
                setDialog({ mode: "create", record: { status: "active" } })
              }
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" /> Add parent
            </Button>
          ) : null
        }
      />

      <div className="sp-card overflow-hidden">
        <div className="border-b border-border p-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search parents"
            className="sm:max-w-xs"
          />
        </div>
        <DataTable
          columns={columns}
          rows={items}
          loading={isLoading}
          emptyTitle="No parents recorded"
          emptyDescription="Add a parent, link them to their children, then give them login access."
        />
      </div>

      <div className="sp-card overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-heading text-[15px] font-bold text-slate-900">
            Parentâ€“student links
          </h2>
          <p className="text-[11px] text-muted-foreground">
            A parent can only see the records of children linked here.
          </p>
        </div>
        <DataTable
          columns={[
            {
              key: "parent_email",
              label: "Parent account",
              render: (row) => row.parent_email || "No login email",
            },
            { key: "student_name", label: "Child" },
            {
              key: "relationship",
              label: "Relationship",
              render: (row) => row.relationship || "Guardian",
            },
            {
              key: "actions",
              label: "",
              className: "text-right",
              cellClassName: "text-right",
              render: (row) =>
                can("parents.edit") ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-600"
                    onClick={() => removeLink.mutateAsync(row.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null,
            },
          ]}
          rows={links.items}
          loading={links.isLoading}
          emptyTitle="No links yet"
          emptyDescription="Use the link icon on a parent to connect them to a child."
        />
      </div>

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit parent" : "Add parent"}
        fields={fields}
        initialValues={dialog?.record}
        onSubmit={handleSubmit}
        pending={save.isPending}
      />

      <RecordDialog
        open={Boolean(linking)}
        onOpenChange={(open) => !open && setLinking(null)}
        title="Link a child"
        fields={[
          {
            name: "student_id",
            label: "Student",
            type: "select",
            required: true,
            options: studentOptions,
            span: "full",
          },
          {
            name: "relationship",
            label: "Relationship",
            type: "select",
            options: RELATIONSHIPS,
          },
        ]}
        initialValues={{ relationship: "Mother" }}
        onSubmit={handleLink}
        pending={saveLink.isPending}
        submitLabel="Link child"
      />

      <RecordDialog
        open={Boolean(inviting)}
        onOpenChange={(open) => !open && setInviting(null)}
        title="Give parent login access"
        description="The parent signs in with this email and only sees their linked children."
        fields={[
          { name: "fullName", label: "Full name", required: true },
          {
            name: "email",
            label: "Email address",
            type: "email",
            required: true,
          },
          { name: "phone", label: "Phone number" },
        ]}
        initialValues={inviting}
        onSubmit={(values) => inviteMutation.mutateAsync(values)}
        pending={inviteMutation.isPending}
        submitLabel="Create invitation"
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.full_name || "parent"}?`}
        description="Their parent-student links are removed too. The login account stays but loses access to children."
        confirmLabel="Delete parent"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}


