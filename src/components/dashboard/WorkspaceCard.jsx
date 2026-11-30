import { Link } from "@tanstack/react-router";
import { ShieldCheck, Settings2, UserCog, Wallet } from "lucide-react";
import { useSchool } from "@/contexts/SchoolContext";

export default function WorkspaceCard() {
  const { roleName, can, school, membership } = useSchool();

  const shortcuts = [
    {
      label: "School settings",
      to: "/settings",
      icon: Settings2,
      perm: "settings.view",
    },
    {
      label: "Roles & permissions",
      to: "/roles-permissions",
      icon: ShieldCheck,
      perm: "roles.view",
    },
    { label: "Staff & roles", to: "/staff", icon: UserCog, perm: "staff.view" },
    { label: "Fee structures", to: "/fees", icon: Wallet, perm: "fees.view" },
  ].filter((s) => can(s.perm));

  return (
    <div className="sp-card p-4 sm:p-5">
      <p className="sp-eyebrow">Active workspace</p>
      <h2 className="mt-1 font-heading text-[15px] font-bold tracking-tight text-slate-900">
        {school?.name}
      </h2>
      <div className="mt-3 rounded-md border border-primary/20 bg-primary/5 px-3 py-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
          Your role
        </p>
        <p className="mt-0.5 text-[13px] font-semibold text-slate-900">
          {roleName}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {membership?.status === "active"
            ? "Active membership"
            : "Membership " + (membership?.status || "pending")}
        </p>
      </div>
      <ul className="mt-3 space-y-1">
        {shortcuts.map((s) => (
          <li key={s.to}>
            <Link
              to={s.to}
              className="flex min-h-[36px] items-center gap-2 rounded-md px-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <s.icon className="h-3.5 w-3.5 text-slate-400" />
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
