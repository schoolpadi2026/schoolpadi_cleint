import {
  LayoutDashboard,
  ClipboardList,
  GraduationCap,
  School,
  BookOpen,
  CalendarCheck2,
  Award,
  Clock3,
  UserCog,
  Users,
  Wallet,
  Bell,
  Megaphone,
  BarChart3,
  ShieldCheck,
  Settings2,
} from "lucide-react";

const ADMIN_ONLY = ["parent"];

export const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard, perm: null }],
  },
  {
    label: "Academic Management",
    items: [
      {
        label: "Admissions",
        to: "/admissions",
        icon: ClipboardList,
        perm: "admissions.view",
        hideForRoles: ADMIN_ONLY,
      },
      {
        label: "Students",
        to: "/students",
        icon: GraduationCap,
        perm: "students.view",
        hideForRoles: ADMIN_ONLY,
      },
      {
        label: "Classes",
        to: "/classes",
        icon: School,
        perm: "classes.view",
        hideForRoles: ADMIN_ONLY,
      },
      {
        label: "Subjects",
        to: "/subjects",
        icon: BookOpen,
        perm: "subjects.view",
        hideForRoles: ADMIN_ONLY,
      },
      {
        label: "Attendance",
        to: "/attendance",
        icon: CalendarCheck2,
        perm: "attendance.view",
        hideForRoles: ADMIN_ONLY,
      },
      { label: "Results", to: "/results", icon: Award, perm: "results.view" },
      {
        label: "Timetable",
        to: "/timetable",
        icon: Clock3,
        perm: "timetable.view",
      },
    ],
  },
  {
    label: "People",
    items: [
      {
        label: "Staff",
        to: "/staff",
        icon: UserCog,
        perm: "staff.view",
        hideForRoles: ADMIN_ONLY,
      },
      {
        label: "Parents",
        to: "/parents",
        icon: Users,
        perm: "parents.view",
        hideForRoles: ADMIN_ONLY,
      },
    ],
  },
  {
    label: "Finance",
    items: [
      {
        label: "Fees & Payments",
        to: "/fees",
        icon: Wallet,
        perm: "fees.view",
      },
    ],
  },
  {
    label: "Communication",
    items: [
      {
        label: "Notifications",
        to: "/notifications",
        icon: Bell,
        perm: "notifications.view",
      },
      {
        label: "Announcements",
        to: "/announcements",
        icon: Megaphone,
        perm: "announcements.view",
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        label: "Reports",
        to: "/reports",
        icon: BarChart3,
        perm: "reports.view",
        hideForRoles: ADMIN_ONLY,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Roles & Permissions",
        to: "/roles-permissions",
        icon: ShieldCheck,
        perm: "roles.view",
        hideForRoles: ADMIN_ONLY,
      },
      {
        label: "School Settings",
        to: "/settings",
        icon: Settings2,
        perm: "settings.view",
        hideForRoles: ADMIN_ONLY,
      },
    ],
  },
];

export function visibleGroups(can, roleKey) {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        (!item.perm || can(item.perm)) &&
        !(item.hideForRoles || []).includes(roleKey),
    ),
  })).filter((group) => group.items.length > 0);
}
