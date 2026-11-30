import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function FieldInput({ field, value, onChange }) {
  const common = "mt-1.5";
  if (field.type === "textarea") {
    return (
      <Textarea
        className={common}
        rows={3}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
      />
    );
  }
  if (field.type === "select") {
    return (
      <select
        className={cn(
          common,
          "flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30",
        )}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{field.placeholder || "Select"}</option>
        {(field.options || []).map((option) => {
          const optionValue =
            typeof option === "string" ? option : option.value;
          const optionLabel =
            typeof option === "string" ? option : option.label;
          return (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          );
        })}
      </select>
    );
  }
  return (
    <Input
      className={common}
      type={field.type || "text"}
      value={value ?? ""}
      onChange={(e) =>
        onChange(field.type === "number" ? e.target.value : e.target.value)
      }
      placeholder={field.placeholder}
    />
  );
}

export default function RecordDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  initialValues,
  onSubmit,
  submitLabel = "Save",
  pending,
}) {
  const [values, setValues] = useState({});
  const [error, setError] = useState("");
  const initialKey = JSON.stringify(initialValues || {});

  useEffect(() => {
    if (open) {
      setValues({ ...(initialValues || {}) });
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKey]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const missing = fields.filter(
      (f) => f.required && !String(values[f.name] ?? "").trim(),
    );
    if (missing.length) {
      setError(`${missing[0].label} is required`);
      return;
    }
    try {
      await onSubmit(values);
      onOpenChange(false);
    } catch (err) {
      const message = err?.message || "Could not save this record";
      setError(message);
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-lg">{title}</DialogTitle>
          {description ? (
            <p className="text-[12px] text-muted-foreground">{description}</p>
          ) : null}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <div
                key={field.name}
                className={field.span === "full" ? "sm:col-span-2" : ""}
              >
                <Label className="text-[12px] font-medium text-slate-700">
                  {field.label}
                  {field.required ? (
                    <span className="text-red-500"> *</span>
                  ) : null}
                </Label>
                <FieldInput
                  field={field}
                  value={values[field.name]}
                  onChange={(next) =>
                    setValues((prev) => ({ ...prev, [field.name]: next }))
                  }
                />
              </div>
            ))}
          </div>
          {error ? (
            <p className="rounded-md bg-red-50 px-3 py-2 text-[12px] text-red-700">
              {error}
            </p>
          ) : null}
          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
