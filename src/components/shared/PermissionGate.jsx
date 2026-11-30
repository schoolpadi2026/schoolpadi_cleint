import { useSchool } from "@/contexts/SchoolContext";

export default function PermissionGate({
  permission,
  children,
  fallback = null,
}) {
  const { can } = useSchool();
  if (!can(permission)) return fallback;
  return children;
}
