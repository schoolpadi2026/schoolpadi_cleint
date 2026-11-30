import { Link } from "@tanstack/react-router";
import {
  CalendarCheck2,
  ClipboardPlus,
  Award,
  Wallet,
  GraduationCap,
  Users,
  TrendingUp,
  Banknote,
} from "lucide-react";
import StatCard from "@/components/shared/StatCard";
import { useSchool } from "@/contexts/SchoolContext";

export default function DashboardHero({ stats, roleName: roleLabel }) {
  const { school, roleName, can, user } = useSchool();
  const greetingName = (user?.full_name || "").split(" ")[0] || "there";

  const actions = [
    {
      label: "Record attendance",
      to: "/attendance",
      icon: CalendarCheck2,
      perm: "attendance.create",
    },
    {
      label: "Enter results",
      to: "/results",
      icon: Award,
      perm: "results.create",
    },
    {
      label: "Record payment",
      to: "/fees",
      icon: Wallet,
      perm: "fees.record_payment",
    },
    {
      label: "New admission",
      to: "/admissions",
      icon: ClipboardPlus,
      perm: "admissions.create",
    },
  ].filter((a) => can(a.perm));

  return (
    <section>
      <div className="relative overflow-hidden rounded-lg bg-[#0D7855] px-5 pb-16 pt-6 text-white sm:px-7 sm:pt-7">
        <div
          className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full opacity-30"
          style={{
            background: "radial-gradient(circle, #F59E0B 0%, transparent 65%)",
          }}
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" />
              {school?.current_session || "2026/2027"} ·{" "}
              {school?.current_term || "First Term"}
            </span>
            <h1 className="mt-3 font-heading text-[26px] font-bold leading-tight tracking-tight sm:text-[32px]">
              Welcome, {greetingName}
            </h1>
            <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-white/80">
              Here is how {school?.name || "your school"} is running today. You
              are signed in as {roleLabel || roleName}.
            </p>
          </div>
          {actions.length ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <Link
                  key={action.to}
                  to={action.to}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-white/12 px-3 text-[12px] font-semibold text-white ring-1 ring-inset ring-white/25 transition-colors hover:bg-white/20"
                >
                  <action.icon className="h-3.5 w-3.5" />
                  {action.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="-mt-11 grid grid-cols-2 gap-3 px-2 sm:gap-4 sm:px-4 lg:grid-cols-4">
        <StatCard
          label="Total enrolled"
          value={stats.students}
          hint={`${stats.newStudents} admission application${stats.newStudents === 1 ? "" : "s"} pending`}
          icon={GraduationCap}
        />
        <StatCard
          label="Daily attendance"
          value={`${stats.attendance}%`}
          hint={`${stats.presentToday} of ${stats.students} present today`}
          icon={TrendingUp}
          tone="amber"
        />
        <StatCard
          label="Fee collection"
          value={`${stats.collectionRate}%`}
          hint={`${stats.collected} collected of ${stats.expected}${stats.feesDemo ? " · Demo sample" : ""}`}
          icon={Banknote}
          tone="primary"
        />
        <StatCard
          label="Active staff"
          value={stats.staff}
          hint={`${stats.teachers} teaching staff`}
          icon={Users}
          tone="slate"
        />
      </div>
    </section>
  );
}
