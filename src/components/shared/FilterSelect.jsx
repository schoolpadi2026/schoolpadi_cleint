import { cn } from "@/lib/utils";

export default function FilterSelect({
  value,
  onChange,
  options = [],
  placeholder = "All",
  className,
  ariaLabel,
}) {
  return (
    <select
      aria-label={ariaLabel || placeholder}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "h-9 min-w-0 rounded-md border border-input bg-white px-2.5 text-[13px] text-slate-700 outline-none focus:ring-2 focus:ring-ring/30",
        className,
      )}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => {
        const optionValue = typeof option === "string" ? option : option.value;
        const optionLabel = typeof option === "string" ? option : option.label;
        return (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        );
      })}
    </select>
  );
}
