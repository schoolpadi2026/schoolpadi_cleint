import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AccessDenied({ module = "this page" }) {
  return (
    <div className="sp-card flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-red-50">
        <ShieldAlert className="h-6 w-6 text-red-500" />
      </span>
      <h2 className="mt-4 font-heading text-lg font-bold text-slate-900">
        Access denied
      </h2>
      <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
        Your role does not include permission to view {module}. Ask your school
        proprietor or administrator to update your role in Roles &amp;
        Permissions.
      </p>
      <Button
        variant="outline"
        className="mt-4"
        onClick={() => window.history.back()}
      >
        Go back
      </Button>
    </div>
  );
}
