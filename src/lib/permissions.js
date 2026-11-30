export const PERMISSION_GROUPS = [
  {
    group: "School Administration",
    modules: [
      { key: "dashboard", label: "Dashboard", actions: ["view"] },
      {
        key: "admissions",
        label: "Admissions",
        actions: ["view", "create", "edit", "delete", "approve", "import"],
      },
    ],
  },
  {
    group: "Student Management",
    modules: [
      {
        key: "students",
        label: "Students",
        actions: ["view", "create", "edit", "delete", "import", "export"],
      },
      {
        key: "parents",
        label: "Parents & Guardians",
        actions: ["view", "create", "edit", "delete"],
      },
    ],
  },
  {
    group: "Academic Management",
    modules: [
      {
        key: "classes",
        label: "Classes",
        actions: ["view", "create", "edit", "delete"],
      },
      {
        key: "subjects",
        label: "Subjects",
        actions: ["view", "create", "edit", "delete"],
      },
      {
        key: "attendance",
        label: "Attendance",
        actions: ["view", "create", "edit", "delete"],
      },
      {
        key: "results",
        label: "Results & Report Cards",
        actions: ["view", "create", "edit", "delete", "approve"],
      },
      {
        key: "timetable",
        label: "Timetable",
        actions: ["view", "create", "edit", "delete"],
      },
    ],
  },
  {
    group: "People Management",
    modules: [
      {
        key: "staff",
        label: "Staff",
        actions: ["view", "create", "edit", "delete"],
      },
      {
        key: "roles",
        label: "Roles & Permissions",
        actions: ["view", "create", "edit", "delete"],
      },
    ],
  },
  {
    group: "Finance",
    modules: [
      {
        key: "fees",
        label: "Fees & Payments",
        actions: [
          "view",
          "create",
          "edit",
          "delete",
          "record_payment",
          "export",
        ],
      },
    ],
  },
  {
    group: "Communication",
    modules: [
      {
        key: "announcements",
        label: "Announcements",
        actions: ["view", "create", "edit", "delete", "publish"],
      },
      { key: "notifications", label: "Notifications", actions: ["view"] },
    ],
  },
  {
    group: "Reports",
    modules: [
      {
        key: "reports",
        label: "Reports & Analytics",
        actions: ["view", "export"],
      },
    ],
  },
  {
    group: "Settings",
    modules: [
      {
        key: "settings",
        label: "School Settings",
        actions: ["view", "edit", "delete"],
      },
    ],
  },
];

export const ACTION_LABELS = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  approve: "Approve",
  import: "Import",
  export: "Export",
  record_payment: "Record payment",
  publish: "Publish",
};

export const ALL_MODULES = PERMISSION_GROUPS.flatMap((g) => g.modules);

const perms = (moduleKey, actions) => actions.map((a) => `${moduleKey}.${a}`);

export const DEFAULT_ROLES = [
  {
    key: "proprietor",
    name: "School Proprietor",
    description:
      "Full authority over this school, its people, records and settings.",
    permissions: ["*"],
  },
  {
    key: "administrator",
    name: "School Administrator",
    description:
      "Runs daily school operations across academic and administrative modules.",
    permissions: ["*"].concat([]),
    exclude: ["settings.delete", "roles.delete"],
  },
  {
    key: "head_teacher",
    name: "Head Teacher",
    description:
      "Leads academic operations: classes, attendance, results and academic reports.",
    permissions: [
      ...perms("dashboard", ["view"]),
      ...perms("students", ["view"]),
      ...perms("admissions", ["view"]),
      ...perms("parents", ["view"]),
      ...perms("classes", ["view", "create", "edit"]),
      ...perms("subjects", ["view", "create", "edit"]),
      ...perms("attendance", ["view", "create", "edit"]),
      ...perms("results", ["view", "create", "edit", "approve"]),
      ...perms("timetable", ["view", "create", "edit", "delete"]),
      ...perms("staff", ["view"]),
      ...perms("announcements", ["view", "create"]),
      ...perms("notifications", ["view"]),
      ...perms("reports", ["view", "export"]),
      ...perms("settings", ["view"]),
    ],
  },
  {
    key: "teacher",
    name: "Teacher",
    description:
      "Works with assigned classes and subjects, attendance and results.",
    permissions: [
      ...perms("dashboard", ["view"]),
      ...perms("students", ["view"]),
      ...perms("classes", ["view"]),
      ...perms("subjects", ["view"]),
      ...perms("attendance", ["view", "create", "edit"]),
      ...perms("results", ["view", "create", "edit"]),
      ...perms("timetable", ["view"]),
      ...perms("announcements", ["view"]),
      ...perms("notifications", ["view"]),
      ...perms("reports", ["view"]),
    ],
  },
  {
    key: "accountant",
    name: "Accountant / Bursar",
    description:
      "Manages fee structures, student fees, payments and financial reports.",
    permissions: [
      ...perms("dashboard", ["view"]),
      ...perms("students", ["view"]),
      ...perms("fees", [
        "view",
        "create",
        "edit",
        "delete",
        "record_payment",
        "export",
      ]),
      ...perms("announcements", ["view"]),
      ...perms("notifications", ["view"]),
      ...perms("reports", ["view", "export"]),
    ],
  },
  {
    key: "registrar",
    name: "Registrar",
    description:
      "Handles admissions, enrolment and student registration records.",
    permissions: [
      ...perms("dashboard", ["view"]),
      ...perms("admissions", ["view", "create", "edit", "approve", "import"]),
      ...perms("students", ["view", "create", "edit"]),
      ...perms("parents", ["view", "create", "edit"]),
      ...perms("classes", ["view"]),
      ...perms("subjects", ["view"]),
      ...perms("announcements", ["view"]),
      ...perms("notifications", ["view"]),
      ...perms("reports", ["view"]),
    ],
  },
  {
    key: "parent",
    name: "Parent",
    description:
      "Views only the records of children linked to their own account.",
    permissions: [
      ...perms("dashboard", ["view"]),
      ...perms("students", ["view"]),
      ...perms("attendance", ["view"]),
      ...perms("results", ["view"]),
      ...perms("timetable", ["view"]),
      ...perms("fees", ["view"]),
      ...perms("announcements", ["view"]),
      ...perms("notifications", ["view"]),
    ],
  },
];

export function resolveDefaultPermissions(role) {
  if (!role.permissions.includes("*")) return role.permissions;
  const all = ALL_MODULES.flatMap((m) => perms(m.key, m.actions));
  const excluded = role.exclude || [];
  return all.filter((p) => !excluded.includes(p));
}

export function moduleLevel(module, permissions) {
  if (!permissions) return "none";
  if (permissions.includes("*")) return "full";
  const granted = module.actions.filter((a) =>
    permissions.includes(`${module.key}.${a}`),
  );
  if (granted.length === 0) return "none";
  if (granted.length === module.actions.length) return "full";
  if (granted.length === 1 && granted[0] === "view") return "view";
  const manageSet = module.actions.filter((a) => a !== "delete");
  if (
    manageSet.every((a) => granted.includes(a)) &&
    !granted.includes("delete")
  )
    return "manage";
  return "custom";
}

export function expandLevel(module, level) {
  const editable = module.actions.filter((a) => a !== "view");
  if (level === "none") return [];
  if (level === "view") return perms(module.key, ["view"]);
  if (level === "manage")
    return perms(module.key, [
      "view",
      ...editable.filter((a) => a !== "delete"),
    ]);
  if (level === "full") return perms(module.key, module.actions);
  return null;
}

export const LEVEL_OPTIONS = [
  { value: "none", label: "No access" },
  { value: "view", label: "View" },
  { value: "manage", label: "Manage" },
  { value: "full", label: "Full access" },
  { value: "custom", label: "Custom" },
];
