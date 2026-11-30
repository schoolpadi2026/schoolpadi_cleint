import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarCheck2 } from "lucide-react";
import ProgressRing from "@/components/shared/ProgressRing";

const BARS = [
  { key: "present", label: "Present", fill: "#0D7855" },
  { key: "late", label: "Late", fill: "#F59E0B" },
  { key: "absent", label: "Absent", fill: "#DC2626" },
  { key: "excused", label: "Excused", fill: "#0284C7" },
];

export default function TodayAttendanceCard({ counts }) {
  const data = BARS.map((bar) => ({
    label: bar.label,
    value: Number(counts[bar.key] || 0),
    fill: bar.fill,
  }));
  const total = Number(counts.total || 0);
  const rate = Number(counts.rate || 0);

  return (
    <div className="sp-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="sp-eyebrow">Today</p>
          <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-slate-900">
            Attendance
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {total
              ? `${total} students marked today`
              : "No register marked yet today"}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <ProgressRing value={rate} size={52} stroke={5} />
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Attendance rate
            </p>
            <p className="font-heading text-[15px] font-bold text-slate-900">
              {rate}%
            </p>
          </div>
        </div>
      </div>

      {total ? (
        <div className="mt-3 h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -24, right: 6, top: 6 }}>
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "#64748B" }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "#94A3B8" }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid #E2E8F0",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {data.map((entry) => (
                  <Cell key={entry.label} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2 rounded-md border border-dashed border-border bg-slate-50/60 px-3 py-6 text-[12px] text-muted-foreground">
          <CalendarCheck2 className="h-4 w-4 text-slate-400" />
          Mark a class register from the Attendance page and it appears here
          immediately.
        </div>
      )}
    </div>
  );
}
