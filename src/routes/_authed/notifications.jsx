import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import AccessDenied from "@/components/shared/AccessDenied";
import FilterSelect from "@/components/shared/FilterSelect";
import { Button } from "@/components/ui/button";
import { useResource } from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import { markNotificationsRead } from "@/lib/schoolService";
import { longDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/notifications")({
  head: () => ({ meta: [{ title: "Notifications Â· SchoolPadi" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { can, schoolId } = useSchool();
  const [filter, setFilter] = useState("");
  const queryClient = useQueryClient();
  const markRead = useDemoFn(markNotificationsRead);

  const allowed = can("notifications.view");
  const { items, isLoading } = useResource("notifications", {
    filter:
      filter === "unread"
        ? { read: false }
        : filter === "read"
          ? { read: true }
          : {},
    sort: "-created_date",
    limit: 100,
    enabled: allowed,
  });

  const mutation = useMutation({
    mutationFn: (ids) => markRead({ data: { ids } }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] }),
    onError: (error) =>
      toast.error(error?.message || "Could not update notifications"),
  });

  const unread = useMemo(() => items.filter((item) => !item.read), [items]);

  if (!allowed) return <AccessDenied module="notifications" />;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Communication"
        title="Notifications"
        description="Messages addressed to you in this school. Announcements sent to other audiences never appear here."
        actions={
          unread.length ? (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => mutation.mutate(unread.map((n) => n.id))}
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </Button>
          ) : null
        }
      />

      <div className="sp-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-border p-3">
          <p className="text-[12px] font-semibold text-slate-600">
            {unread.length} unread of {items.length}
          </p>
          <FilterSelect
            value={filter}
            onChange={setFilter}
            options={[
              { value: "unread", label: "Unread" },
              { value: "read", label: "Read" },
            ]}
            placeholder="All notifications"
          />
        </div>

        {isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded bg-slate-100"
              />
            ))}
          </div>
        ) : !items.length ? (
          <EmptyState
            icon={Bell}
            title="No notifications"
            description="Messages sent to you by the school appear here."
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "flex gap-3 px-4 py-3",
                  !item.read && "bg-primary/[0.03]",
                )}
              >
                <span
                  className={cn(
                    "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                    item.read ? "bg-slate-300" : "bg-primary",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      {item.type || "notice"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {longDate(item.created_date)}
                  </p>
                </div>
                {!item.read ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 text-[11px]"
                    onClick={() => mutation.mutate([item.id])}
                  >
                    Mark read
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}


