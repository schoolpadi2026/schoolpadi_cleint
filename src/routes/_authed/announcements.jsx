import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import AccessDenied from "@/components/shared/AccessDenied";
import RecordDialog from "@/components/shared/RecordDialog";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useResource, useDeleteRecord } from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import { saveAnnouncement } from "@/lib/schoolService";
import { longDate } from "@/lib/format";

export const Route = createFileRoute("/_authed/announcements")({
  head: () => ({ meta: [{ title: "Announcements Â· SchoolPadi" }] }),
  component: AnnouncementsPage,
});

const AUDIENCES = [
  { value: "all", label: "Everyone in the school" },
  { value: "teachers", label: "Teachers and academic staff" },
  { value: "parents", label: "Parents and guardians" },
  { value: "class", label: "One class (their parents)" },
];

function AnnouncementsPage() {
  const { can, schoolId } = useSchool();
  const [dialog, setDialog] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const queryClient = useQueryClient();
  const publish = useDemoFn(saveAnnouncement);
  const remove = useDeleteRecord("announcements");

  const allowed = can("announcements.view");
  const { items, isLoading } = useResource("announcements", {
    sort: "-created_date",
    limit: 100,
    enabled: allowed,
  });
  const classes = useResource("classes", {
    limit: 100,
    enabled: can("classes.view"),
  });

  const mutation = useMutation({
    mutationFn: (values) =>
      publish({ data: { ...values } }),
    onSuccess: (result) => {
      toast.success(
        `Published to ${result.notified} recipient${result.notified === 1 ? "" : "s"}`,
      );
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      setDialog(null);
    },
    onError: (error) =>
      toast.error(error?.message || "Could not publish the announcement"),
  });

  if (!allowed) return <AccessDenied module="announcements" />;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Communication"
        title="Announcements"
        description="Notices published to the school. Each announcement creates a notification for its audience."
        actions={
          can("announcements.create") ? (
            <Button
              onClick={() => setDialog({ audience: "all" })}
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" /> New announcement
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-lg bg-white" />
      ) : !items.length ? (
        <div className="sp-card">
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Publish a notice for parents, teachers or the whole school."
          />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="sp-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-heading text-[15px] font-bold leading-snug text-slate-900">
                    {item.title}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {item.author_name || "School office"} Â·{" "}
                    {longDate(item.published_at || item.created_date)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                    {item.audience || "all"}
                  </span>
                  {can("announcements.delete") ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-red-600"
                      onClick={() => setToDelete(item)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 whitespace-pre-line text-[12px] leading-relaxed text-slate-600">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      )}

      <RecordDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
        title="New announcement"
        description="Recipients receive an in-app notification. Email delivery depends on your school's email configuration."
        fields={[
          { name: "title", label: "Title", required: true, span: "full" },
          {
            name: "body",
            label: "Message",
            type: "textarea",
            required: true,
            span: "full",
          },
          {
            name: "audience",
            label: "Audience",
            type: "select",
            required: true,
            options: AUDIENCES,
          },
          {
            name: "classId",
            label: "Class (for class notices)",
            type: "select",
            options: classes.items.map((c) => ({ value: c.id, label: c.name })),
          },
        ]}
        initialValues={dialog}
        onSubmit={(values) => mutation.mutateAsync(values)}
        pending={mutation.isPending}
        submitLabel="Publish"
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete this announcement?"
        description="The notice disappears from the school feed. Notifications already delivered are kept."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}


