import EmptyState from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";

export default function DataTable({
  columns,
  rows,
  loading,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRowClick,
  className,
}) {
  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="h-9 animate-pulse rounded bg-slate-100" />
        ))}
      </div>
    );
  }

  if (!rows?.length) {
    return (
      <EmptyState
        title={emptyTitle || "Nothing here yet"}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full min-w-[640px] text-left">
        <thead>
          <tr className="border-b border-border bg-slate-50/70">
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn("sp-table-head px-4 py-2.5", column.className)}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.id || index}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                "border-b border-border/70 last:border-0",
                onRowClick
                  ? "cursor-pointer hover:bg-slate-50"
                  : "hover:bg-slate-50/50",
              )}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    "px-4 py-2.5 align-middle text-[13px] text-slate-700",
                    column.cellClassName,
                  )}
                >
                  {column.render
                    ? column.render(row)
                    : (row[column.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
