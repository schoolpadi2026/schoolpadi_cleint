export function naira(amount, opts = {}) {
  const value = Number(amount || 0);
  return `₦${value.toLocaleString("en-NG", { maximumFractionDigits: 0, ...opts })}`;
}

export function compactNaira(amount) {
  const value = Number(amount || 0);
  if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₦${(value / 1_000).toFixed(0)}K`;
  return `₦${value.toLocaleString("en-NG")}`;
}

export function shortDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function longDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function fullName(person) {
  if (!person) return "—";
  if (person.full_name) return person.full_name;
  return [person.first_name, person.middle_name, person.last_name]
    .filter(Boolean)
    .join(" ");
}

export function initials(name) {
  return String(name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export const NIGERIAN_STATES = [
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "FCT Abuja",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
];

export const FEE_CATEGORIES = [
  "Tuition",
  "Registration",
  "Examination",
  "Development levy",
  "Books",
  "Uniform",
  "Transport",
  "Other charges",
];

export const TERMS = ["First Term", "Second Term", "Third Term"];

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export const GENDERS = ["Male", "Female"];

export const RELATIONSHIPS = [
  "Father",
  "Mother",
  "Guardian",
  "Sponsor",
  "Other",
];
