import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import DataTable from "@/components/shared/DataTable";
import StatusBadge from "@/components/shared/StatusBadge";
import RecordDialog from "@/components/shared/RecordDialog";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import SearchInput from "@/components/shared/SearchInput";
import AccessDenied from "@/components/shared/AccessDenied";
import FilterSelect from "@/components/shared/FilterSelect";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  useResource,
  useSaveRecord,
  useDeleteRecord,
} from "@/hooks/useResource";
import useDebounced from "@/hooks/useDebounced";
import { useSchool } from "@/contexts/SchoolContext";
import { inviteMember, saveMembershipRole } from "@/lib/schoolService";
import { DEFAULT_ROLES } from "@/lib/permissions";
import { GENDERS, shortDate, todayISO } from "@/lib/format";

export const Route = createFileRoute("/_authed/staff")({
  head: () => ({ meta: [{ title: "Staff Â· SchoolPadi" }] }),
  component: StaffPage,
});

const POSITIONS = [
  "Teacher",
  "Head Teacher",
  "Administrator",
  "Accountant",
  "Registrar",
  "Support staff",
];
const DEPARTMENTS = ["Academic", "Administration", "Finance", "Operations"];
const STAFF_ROLES = DEFAULT_ROLES.filter(
  (role) => role.key !== "proprietor",
).map((role) => ({
  value: role.key,
  label: role.name,
}));

function StaffPage() {
  const { can, schoolId } = useSchool();
  const [tab, setTab] = useState("directory");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(null);
  const [inviting, setInviting] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);
  const queryClient = useQueryClient();
  const invite = useDemoFn(inviteMember);
  const changeMembership = useDemoFn(saveMembershipRole);

  const allowed = can("staff.view");
  const { items, isLoading } = useResource("staff", {
    search: debouncedSearch,
    limit: 100,
    enabled: allowed,
  });
  const memberships = useResource("memberships", {
    limit: 100,
    enabled: can("roles.view"),
  });
  const save = useSaveRecord("staff");
  const remove = useDeleteRecord("staff");

  const inviteMutation = useMutation({
    mutationFn: (values) =>
      invite({ data: { kind: "staff", ...values } }),
    onSuccess: (result) => {
      toast.success(
        result.emailSent
          ? "Invitation sent by email"
          : "Invitation created. Email delivery is not configured, so share the login link directly.",
      );
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      setInviting(null);
    },
    onError: (error) =>
      toast.error(error?.message || "Could not create the invitation"),
  });

  const membershipMutation = useMutation({
    mutationFn: (values) =>
      changeMembership({ data: { ...values } }),
    onSuccess: () => {
      toast.success("Access updated");
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
    },
    onError: (error) =>
      toast.error(error?.message || "Could not update access"),
  });

  if (!allowed) return <AccessDenied module="staff records" />;

  const fields = [
    { name: "full_name", label: "Full name", required: true },
    { name: "email", label: "Email address", type: "email", required: true },
    { name: "phone", label: "Phone number" },
    { name: "gender", label: "Gender", type: "select", options: GENDERS },
    { name: "staff_id", label: "Staff ID" },
    { name: "position", label: "Position", type: "select", options: POSITIONS },
    {
      name: "department",
      label: "Department",
      type: "select",
      options: DEPARTMENTS,
    },
    { name: "employment_date", label: "Employment date", type: "date" },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["active", "inactive", "suspended"],
    },
    { name: "address", label: "Address", type: "textarea", span: "full" },
  ];

  const handleSubmit = async (values) => {
    const payload = { ...values };
    if (dialog?.record?.id) payload.id = dialog.record.id;
    await save.mutateAsync(payload);
    toast.success("Staff record saved");
  };

  const directoryColumns = [
    {
      key: "full_name",
      label: "Staff",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.full_name}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.email || "No email"}
          </p>
        </div>
      ),
    },
    {
      key: "staff_id",
      label: "Staff ID",
      render: (row) => row.staff_id || "â€”",
    },
    {
      key: "position",
      label: "Position",
      render: (row) => row.position || "â€”",
    },
    {
      key: "department",
      label: "Department",
      render: (row) => row.department || "â€”",
    },
    {
      key: "employment_date",
      label: "Employed",
      render: (row) => shortDate(row.employment_date),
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
          {can("staff.create") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Invite to workspace"
              onClick={() =>
                setInviting({
                  email: row.email,
                  fullName: row.full_name,
                  phone: row.phone,
                  roleKey: "teacher",
                })
              }
            >
              <MailPlus className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("staff.edit") ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDialog({ mode: "edit", record: row })}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {can("staff.delete") ? (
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
        title="Staff"
        description="Employment records, workspace access and the role each staff member holds in this school."
        actions={
          can("staff.create") ? (
            <Button
              onClick={() =>
                setDialog({
                  mode: "create",
                  record: { status: "active", employment_date: todayISO() },
                })
              }
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" /> Add staff
            </Button>
          ) : null
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-9">
          <TabsTrigger value="directory" className="text-[12px]">
            Directory
          </TabsTrigger>
          <TabsTrigger
            value="access"
            className="text-[12px]"
            disabled={!can("roles.view")}
          >
            Accounts & access
          </TabsTrigger>
        </TabsList>

        <TabsContent value="directory" className="mt-3">
          <div className="sp-card overflow-hidden">
            <div className="border-b border-border p-3">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search staff"
                className="sm:max-w-xs"
              />
            </div>
            <DataTable
              columns={directoryColumns}
              rows={items}
              loading={isLoading}
              emptyTitle="No staff records"
              emptyDescription="Add staff records, then invite each person to sign in with their own account."
            />
          </div>
        </TabsContent>

        <TabsContent value="access" className="mt-3">
          <div className="sp-card overflow-hidden">
            <div className="border-b border-border px-4 py-3">
              <h2 className="font-heading text-[15px] font-bold text-slate-900">
                Workspace accounts
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Roles control what each person can see and do. You cannot change
                your own role.
              </p>
            </div>
            <DataTable
              columns={[
                {
                  key: "user_email",
                  label: "Person",
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-slate-900">
                        {row.full_name || row.user_email}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {row.user_email}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "role",
                  label: "Role",
                  render: (row) => (
                    <FilterSelect
                      value={row.role_key}
                      placeholder="Select role"
                      options={STAFF_ROLES}
                      onChange={(value) =>
                        membershipMutation.mutate({
                          membershipId: row.id,
                          roleId: "",
                          roleKey: value,
                        })
                      }
                    />
                  ),
                },
                {
                  key: "status",
                  label: "Status",
                  render: (row) => (
                    <FilterSelect
                      value={row.status}
                      placeholder="Status"
                      options={[
                        "active",
                        "invited",
                        "suspended",
                        "deactivated",
                      ]}
                      onChange={(value) =>
                        membershipMutation.mutate({
                          membershipId: row.id,
                          status: value,
                        })
                      }
                    />
                  ),
                },
                {
                  key: "joined_at",
                  label: "Joined",
                  render: (row) => shortDate(row.joined_at || row.invited_at),
                },
              ]}
              rows={memberships.items}
              loading={memberships.isLoading}
              emptyTitle="No accounts yet"
              emptyDescription="Invite a staff member to give them access to this school workspace."
            />
          </div>
        </TabsContent>
      </Tabs>

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit staff record" : "Add staff"}
        fields={fields}
        initialValues={dialog?.record}
        onSubmit={handleSubmit}
        pending={save.isPending}
      />

      <RecordDialog
        open={Boolean(inviting)}
        onOpenChange={(open) => !open && setInviting(null)}
        title="Invite to workspace"
        description="The person signs in with this email address. Their role decides what they can access."
        fields={[
          { name: "fullName", label: "Full name", required: true },
          {
            name: "email",
            label: "Email address",
            type: "email",
            required: true,
          },
          {
            name: "roleKey",
            label: "Role",
            type: "select",
            required: true,
            options: STAFF_ROLES,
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
        title={`Delete ${toDelete?.full_name || "staff record"}?`}
        description="This removes the employment record. Their login account is managed separately under Accounts & access."
        confirmLabel="Delete record"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}


