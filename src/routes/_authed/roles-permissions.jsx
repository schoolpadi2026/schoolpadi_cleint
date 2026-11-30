import { Fragment, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Info, Plus, Save, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import AccessDenied from "@/components/shared/AccessDenied";
import RecordDialog from "@/components/shared/RecordDialog";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useResource } from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import { saveRole, deleteRole } from "@/lib/schoolService";
import {
  PERMISSION_GROUPS,
  LEVEL_OPTIONS,
  ACTION_LABELS,
  moduleLevel,
  expandLevel,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/roles-permissions")({
  head: () => ({ meta: [{ title: "Roles & permissions Â· SchoolPadi" }] }),
  component: RolesPage,
});

function RolesPage() {
  const { can, schoolId, roleKey } = useSchool();
  const queryClient = useQueryClient();
  const saveRoleFn = useDemoFn(saveRole);
  const deleteRoleFn = useDemoFn(deleteRole);

  const [draft, setDraft] = useState({});
  const [custom, setCustom] = useState(null);
  const [newRole, setNewRole] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const allowed = can("roles.view");
  const roles = useResource("roles", { limit: 50, enabled: allowed });
  const memberships = useResource("memberships", {
    limit: 300,
    enabled: allowed,
  });

  const saveMutation = useMutation({
    mutationFn: (values) =>
      saveRoleFn({ data: { role: values } }),
    onSuccess: () => {
      toast.success("Permissions saved");
      setDraft({});
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
    },
    onError: (error) =>
      toast.error(error?.message || "Could not save permissions"),
  });

  const deleteMutation = useMutation({
    mutationFn: (values) =>
      deleteRoleFn({ data: { ...values } }),
    onSuccess: (result) => {
      toast.success(
        `Role deleted${result.reassigned ? `, ${result.reassigned} member(s) reassigned` : ""}`,
      );
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
    },
    onError: (error) =>
      toast.error(error?.message || "Could not delete the role"),
  });

  const memberCounts = useMemo(() => {
    const map = {};
    for (const membership of memberships.items)
      map[membership.role_id] = (map[membership.role_id] || 0) + 1;
    return map;
  }, [memberships.items]);

  const permissionsFor = (role) => draft[role.id] ?? role.permissions ?? [];
  const dirty = Object.keys(draft).length > 0;

  if (!allowed) return <AccessDenied module="roles and permissions" />;

  const handleLevel = (role, module, level) => {
    if (level === "custom") {
      setCustom({ roleId: role.id, roleName: role.name, module });
      return;
    }
    const expanded = expandLevel(module, level) || [];
    const current = permissionsFor(role);
    const others = current.filter(
      (permission) => !permission.startsWith(`${module.key}.`),
    );
    setDraft((prev) => ({ ...prev, [role.id]: [...others, ...expanded] }));
  };

  const toggleAction = (roleId, module, action, checked) => {
    const role = roles.items.find((r) => r.id === roleId);
    const current = draft[roleId] ?? role?.permissions ?? [];
    const key = `${module.key}.${action}`;
    const next = checked
      ? [...new Set([...current, key])]
      : current.filter((permission) => permission !== key);
    setDraft((prev) => ({ ...prev, [roleId]: next }));
  };

  const handleSave = async () => {
    const changed = roles.items.filter((role) => draft[role.id]);
    if (!changed.length) return;
    for (const role of changed) {
      await saveMutation.mutateAsync({
        id: role.id,
        name: role.name,
        description: role.description,
        permissions: draft[role.id],
      });
    }
  };

  const handleCreateRole = async (values) => {
    const source = roles.items.find((role) => role.id === values.copyFrom);
    await saveMutation.mutateAsync({
      name: values.name,
      description: values.description,
      permissions: source
        ? [...(source.permissions || [])].filter((p) => p !== "*")
        : [],
    });
    setNewRole(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Administration"
        title="Roles & permissions"
        description="Set what each role can do in this school. Permissions are enforced by the server on every read and write, not only in the interface."
        actions={
          <div className="flex flex-wrap gap-2">
            {can("roles.create") ? (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setNewRole({ copyFrom: "" })}
              >
                <Plus className="h-3.5 w-3.5" /> New role
              </Button>
            ) : null}
            {can("roles.edit") && dirty ? (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={handleSave}
                disabled={saveMutation.isPending}
              >
                <Save className="h-3.5 w-3.5" />{" "}
                {saveMutation.isPending ? "Savingâ€¦" : "Save changes"}
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-[12px] text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Five levels: <strong>No access</strong>, <strong>View</strong>,{" "}
          <strong>Manage</strong> (create and edit),{" "}
          <strong>Full access</strong> (includes delete), and{" "}
          <strong>Custom</strong> for individual actions such as approve, import
          or record payment. The proprietor role always keeps full access.
        </p>
      </div>

      {roles.isLoading ? (
        <div className="sp-card p-4">
          <div className="h-72 animate-pulse rounded-md bg-slate-100" />
        </div>
      ) : (
        <div className="sp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-slate-50/80">
                  <th className="sticky left-0 z-10 min-w-[220px] bg-slate-50/95 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Module
                  </th>
                  {roles.items.map((role) => (
                    <th
                      key={role.id}
                      className="min-w-[150px] border-l border-border px-3 py-3 align-top"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <p className="text-[12px] font-bold text-slate-900">
                            {role.name}
                          </p>
                          <p className="text-[10px] font-medium text-muted-foreground">
                            {memberCounts[role.id] || 0} member
                            {(memberCounts[role.id] || 0) === 1 ? "" : "s"}
                          </p>
                        </div>
                        {!role.is_system && can("roles.delete") ? (
                          <button
                            type="button"
                            className="text-slate-300 hover:text-red-600"
                            onClick={() => setDeleting(role)}
                            aria-label="Delete role"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_GROUPS.map((group) => (
                  <Fragment key={group.group}>
                    <tr className="bg-slate-100/70">
                      <td
                        colSpan={roles.items.length + 1}
                        className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500"
                      >
                        {group.group}
                      </td>
                    </tr>
                    {group.modules.map((module) => (
                      <tr
                        key={module.key}
                        className="border-b border-border/70"
                      >
                        <td className="sticky left-0 z-10 bg-white px-4 py-2 text-[12px] font-medium text-slate-800">
                          {module.label}
                        </td>
                        {roles.items.map((role) => {
                          const locked = role.key === "proprietor";
                          const level = moduleLevel(
                            module,
                            permissionsFor(role),
                          );
                          return (
                            <td
                              key={role.id}
                              className="border-l border-border/70 px-2 py-1.5"
                            >
                              <select
                                value={level}
                                disabled={locked || !can("roles.edit")}
                                onChange={(event) =>
                                  handleLevel(role, module, event.target.value)
                                }
                                className={cn(
                                  "h-8 w-full rounded-md border px-1.5 text-[11px] font-medium outline-none",
                                  level === "none"
                                    ? "border-border bg-white text-slate-400"
                                    : level === "full"
                                      ? "border-primary/30 bg-primary/10 text-primary"
                                      : "border-border bg-white text-slate-700",
                                )}
                              >
                                {LEVEL_OPTIONS.map((option) => (
                                  <option
                                    key={option.value}
                                    value={option.value}
                                  >
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5" /> You are signed in as{" "}
        <strong className="font-semibold">{roleKey}</strong>. You cannot change
        your own role or membership.
      </p>

      <Dialog
        open={Boolean(custom)}
        onOpenChange={(open) => !open && setCustom(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="font-heading text-base">
              Custom permissions Â· {custom?.module?.label}
            </DialogTitle>
            <p className="text-[12px] text-muted-foreground">
              Role: {custom?.roleName}
            </p>
          </DialogHeader>
          <div className="space-y-2">
            {(custom?.module?.actions || []).map((action) => {
              const role = roles.items.find((r) => r.id === custom.roleId);
              const checked = permissionsFor(role).includes(
                `${custom.module.key}.${action}`,
              );
              return (
                <label
                  key={action}
                  className="flex min-h-[36px] items-center gap-2.5 rounded-md border border-border px-3"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      toggleAction(
                        custom.roleId,
                        custom.module,
                        action,
                        Boolean(value),
                      )
                    }
                  />
                  <span className="text-[13px] text-slate-700">
                    {ACTION_LABELS[action] || action}
                  </span>
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button onClick={() => setCustom(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RecordDialog
        open={Boolean(newRole)}
        onOpenChange={(open) => !open && setNewRole(null)}
        title="New custom role"
        description="Start from an existing role, then adjust its permissions in the matrix."
        fields={[
          { name: "name", label: "Role name", required: true, span: "full" },
          { name: "description", label: "Description", span: "full" },
          {
            name: "copyFrom",
            label: "Copy permissions from",
            type: "select",
            options: roles.items.map((role) => ({
              value: role.id,
              label: role.name,
            })),
          },
        ]}
        initialValues={newRole}
        onSubmit={handleCreateRole}
        pending={saveMutation.isPending}
        submitLabel="Create role"
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name || "role"}?`}
        description={`This role has ${memberCounts[deleting?.id] || 0} member(s). Choose a replacement role below; members are never moved to the proprietor role.`}
        confirmLabel="Delete role"
        destructive
        onConfirm={() => {
          const replacement = roles.items.find(
            (role) => role.id !== deleting.id && role.key !== "proprietor",
          );
          deleteMutation.mutate({
            roleId: deleting.id,
            replacementRoleId: memberCounts[deleting.id]
              ? replacement?.id
              : undefined,
          });
        }}
      />
    </div>
  );
}


