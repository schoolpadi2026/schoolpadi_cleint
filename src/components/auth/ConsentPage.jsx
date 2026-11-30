import { Loader2, ShieldCheck } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";

// Local demonstration of an authorization consent screen; approving it does not grant
// an external client access or perform real authentication.

const OPERATION_VERBS = {
  read: "view",
  create: "create",
  update: "edit",
  delete: "delete",
};
const COLLAPSED_DATA_ROWS = 6;

// Entity tools arrive one per operation; show each entity once, naming only the
// operations it actually grants.
function groupTools(tools) {
  const operationsByEntity = new Map();
  const agents = [];
  const actions = [];
  for (const tool of tools) {
    if (tool.kind === "entity" && tool.entity) {
      if (!operationsByEntity.has(tool.entity))
        operationsByEntity.set(tool.entity, []);
      operationsByEntity.get(tool.entity).push(tool.operation);
    } else if (tool.kind === "agent") {
      agents.push(tool);
    } else {
      actions.push(tool);
    }
  }
  const data = [...operationsByEntity].map(([entity, operations]) => ({
    entity,
    operations: Object.keys(OPERATION_VERBS).filter((op) =>
      operations.includes(op),
    ),
  }));
  return { data, agents, actions };
}

const humanize = (name) =>
  name
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ") || name;

// "View, create and delete records" — delete is emphasized so it doesn't hide
// among harmless verbs.
function OperationSummary({ operations }) {
  return (
    <>
      {operations.map((op, i) => {
        const verb = OPERATION_VERBS[op];
        const separator =
          i === 0 ? "" : i === operations.length - 1 ? " and " : ", ";
        return (
          <Fragment key={op}>
            {separator}
            <span
              className={
                op === "delete" ? "font-medium text-destructive" : undefined
              }
            >
              {i === 0 ? verb[0].toUpperCase() + verb.slice(1) : verb}
            </span>
          </Fragment>
        );
      })}{" "}
      records
    </>
  );
}

function ToolSection({ title, children }) {
  return (
    <section>
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
        {title}
      </h3>
      <ul className="divide-y divide-border rounded-lg border border-border">
        {children}
      </ul>
    </section>
  );
}

function ToolRow({ title, children }) {
  return (
    <li className="flex flex-col gap-0.5 px-3 py-2">
      <span className="font-medium text-foreground">{title}</span>
      {children && <span className="text-muted-foreground">{children}</span>}
    </li>
  );
}

export function ConsentPage() {
  // Read the sample context used to decide whether the demo screen can be shown.
  const ctx = new URLSearchParams(window.location.search).get("ctx");
  const [info, setInfo] = useState(null);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [decided, setDecided] = useState("");
  const [error, setError] = useState("");
  const [showAllData, setShowAllData] = useState(false);

  useEffect(() => {
    if (!ctx) setError("This demonstration request has no sample context.");
    else
      setInfo({
        client_name: "SchoolPadi Demo Connector",
        app_name: "SchoolPadi Demo",
        tools: [
          { kind: "entity", entity: "Students", operation: "read" },
          { kind: "entity", entity: "Attendance", operation: "read" },
          { kind: "action", name: "View sample reports", title: "View sample reports", description: "See demonstration-only school summaries." },
        ],
      });
    setChecking(false);
  }, [ctx]);

  const respond = async (action) => {
    setSubmitting(true);
    setError("");
    setDecided(action);
    setSubmitting(false);
  };

  if (checking) {
    return (
      <AuthLayout icon={ShieldCheck} title="Authorize access">
        <div className="flex items-center justify-center py-6 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
          Loading…
        </div>
      </AuthLayout>
    );
  }

  const client = info?.client_name || "An AI client";
  const appName = info?.app_name || "this app";

  if (decided) {
    return (
      <AuthLayout
        icon={ShieldCheck}
        title={decided === "approve" ? "Access granted" : "Access denied"}
        subtitle={`Demo only: no external access was granted. You can return to ${client}.`}
      />
    );
  }
  // No consent details means nothing trustworthy to approve.
  if (error && !info) {
    return (
      <AuthLayout icon={ShieldCheck} title="Authorize access">
        <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      </AuthLayout>
    );
  }

  const tools = Array.isArray(info.tools) ? info.tools : [];
  const { data, agents, actions } = groupTools(tools);
  return (
    <AuthLayout
      icon={ShieldCheck}
      title="Authorize access"
      subtitle={`${client} is previewing sample access to ${appName}. This consent is not connected to an external service.`}
    >
      {error && (
        <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <p className="mb-3 text-sm font-medium text-foreground">
        {tools.length ? `${client} will be able to:` : "No tools requested"}
      </p>
      {tools.length > 0 && (
        <div className="space-y-4 text-sm mb-6">
          {data.length > 0 && (
            <ToolSection title={`Data (${data.length})`}>
              {(showAllData ? data : data.slice(0, COLLAPSED_DATA_ROWS)).map(
                ({ entity, operations }) => (
                  <ToolRow key={entity} title={entity}>
                    <OperationSummary operations={operations} />
                  </ToolRow>
                ),
              )}
              {data.length > COLLAPSED_DATA_ROWS && (
                <li className="px-3 py-2">
                  <button
                    type="button"
                    className="text-sm font-medium text-primary hover:underline"
                    onClick={() => setShowAllData((shown) => !shown)}
                  >
                    {showAllData ? "Show less" : `Show all ${data.length}`}
                  </button>
                </li>
              )}
            </ToolSection>
          )}
          {agents.length > 0 && (
            <ToolSection title="Agents">
              {agents.map((tool) => (
                <ToolRow
                  key={tool.name}
                  title={
                    tool.agent ? humanize(tool.agent) : tool.title || tool.name
                  }
                >
                  {tool.description}
                </ToolRow>
              ))}
            </ToolSection>
          )}
          {actions.length > 0 && (
            <ToolSection title="Actions">
              {actions.map((tool) => (
                <ToolRow key={tool.name} title={tool.title || tool.name}>
                  {tool.description}
                </ToolRow>
              ))}
            </ToolSection>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <Button
          variant="outline"
          className="h-12 flex-1 font-medium"
          disabled={submitting}
          onClick={() => respond("deny")}
        >
          Deny
        </Button>
        <Button
          className="h-12 flex-1 font-medium"
          disabled={submitting}
          onClick={() => respond("approve")}
        >
          {submitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          Approve
        </Button>
      </div>
    </AuthLayout>
  );
}
