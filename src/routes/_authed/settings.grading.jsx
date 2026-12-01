import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSchool } from "@/contexts/SchoolContext";
import { useSaveRecord } from "@/hooks/useResource";
import { DEFAULT_GRADING_SCALE } from "@/lib/grading";

export const Route = createFileRoute("/_authed/settings/grading")({
  component: GradingSettings,
});

function GradingSettings() {
  const { school, can, refresh } = useSchool();
  const save = useSaveRecord("school");
  const [rows, setRows] = useState([]);
  const [invalidStoredScale, setInvalidStoredScale] = useState(false);
  const editable = can("settings.edit");

  useEffect(() => {
    const storedScale = school?.grading_scale;
    const missingScale = storedScale === null || storedScale === undefined || (Array.isArray(storedScale) && storedScale.length === 0);
    setInvalidStoredScale(Boolean(!missingScale && !Array.isArray(storedScale)));
    setRows(missingScale ? DEFAULT_GRADING_SCALE : Array.isArray(storedScale) ? storedScale : []);
  }, [school]);

  const update = (index, key, value) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === index
          ? {
              ...row,
              [key]: key === "grade" || key === "remark"
                ? value
                : key === "is_pass"
                  ? value === "unset" ? undefined : value === "true"
                  : Number(value),
            }
          : row,
      ),
    );
  };

  const handleSave = async () => {
    const invalid = rows.find((row) => Number(row.min) > Number(row.max));
    if (invalid) {
      toast.error("A grade range cannot start above where it ends");
      return;
    }
    await save.mutateAsync({ grading_scale: rows });
    toast.success("Grading scale updated");
    await refresh();
  };

  return (
    <div className="sp-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-[15px] font-bold text-slate-900">
            Grading scale
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Grades and remarks are calculated from these ranges when results are saved. Pass rates require an explicit pass status for every grade.
          </p>
        </div>
        {editable ? (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  { min: 0, max: 0, grade: "", remark: "", is_pass: false },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add grade
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={handleSave}
              disabled={save.isPending}
            >
              <Save className="h-3.5 w-3.5" /> Save
            </Button>
          </div>
        ) : null}
      </div>

      {invalidStoredScale ? (
        <p role="alert" className="mt-3 text-[12px] text-red-700">
          The saved grading scale is not a valid list. It has not been replaced with defaults; correct the stored scale before editing results.
        </p>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[700px] text-left">
          <thead>
            <tr className="border-b border-border bg-slate-50/70">
              <th className="sp-table-head px-3 py-2">Grade</th>
              <th className="sp-table-head px-3 py-2">From</th>
              <th className="sp-table-head px-3 py-2">To</th>
              <th className="sp-table-head px-3 py-2">Remark</th>
              <th className="sp-table-head px-3 py-2">Pass status</th>
              <th className="sp-table-head px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={index}
                className="border-b border-border/70 last:border-0"
              >
                <td className="px-3 py-2">
                  <Input
                    value={row.grade || ""}
                    onChange={(e) => update(index, "grade", e.target.value)}
                    disabled={!editable}
                    className="h-8 w-16"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    value={row.min ?? 0}
                    onChange={(e) => update(index, "min", e.target.value)}
                    disabled={!editable}
                    className="h-8 w-20"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    value={row.max ?? 0}
                    onChange={(e) => update(index, "max", e.target.value)}
                    disabled={!editable}
                    className="h-8 w-20"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    value={row.remark || ""}
                    onChange={(e) => update(index, "remark", e.target.value)}
                    disabled={!editable}
                    className="h-8"
                  />
                </td>
                <td className="px-3 py-2">
                  <select
                    value={row.is_pass === true ? "true" : row.is_pass === false ? "false" : "unset"}
                    onChange={(event) => update(index, "is_pass", event.target.value)}
                    disabled={!editable}
                    className="h-8 rounded-md border border-input bg-white px-2 text-[12px]"
                    aria-label={`Pass status for grade ${row.grade || index + 1}`}
                  >
                    <option value="unset">Unspecified</option>
                    <option value="true">Pass</option>
                    <option value="false">Fail</option>
                  </select>
                </td>
                <td className="px-3 py-2 text-right">
                  {editable ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-600"
                      onClick={() =>
                        setRows((prev) => prev.filter((_, i) => i !== index))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
