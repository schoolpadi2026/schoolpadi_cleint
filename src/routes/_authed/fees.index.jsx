import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Banknote, Plus, Receipt, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import DataTable from "@/components/shared/DataTable";
import StatusBadge from "@/components/shared/StatusBadge";
import RecordDialog from "@/components/shared/RecordDialog";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import SearchInput from "@/components/shared/SearchInput";
import FilterSelect from "@/components/shared/FilterSelect";
import AccessDenied from "@/components/shared/AccessDenied";
import EmptyState from "@/components/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  useResource,
  useSaveRecord,
  useDeleteRecord,
} from "@/hooks/useResource";
import useDebounced from "@/hooks/useDebounced";
import { useSchool } from "@/contexts/SchoolContext";
import { recordPayment } from "@/lib/schoolService";
import {
  FEE_CATEGORIES,
  fullName,
  naira,
  shortDate,
  todayISO,
} from "@/lib/format";

export const Route = createFileRoute("/_authed/fees/")({
  head: () => ({ meta: [{ title: "Fees & payments Â· SchoolPadi" }] }),
  component: FeesPage,
});

function FeesPage() {
  const { can, roleKey, schoolId, academicContext } = useSchool();
  const periodConfigured = Boolean(academicContext?.session && academicContext?.term);
  const periodOpen = Boolean(academicContext?.isActive);
  const isParent = roleKey === "parent";
  const [tab, setTab] = useState(isParent ? "fees" : "structures");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [structureDialog, setStructureDialog] = useState(null);
  const [billing, setBilling] = useState(null);
  const [paymentDialog, setPaymentDialog] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);
  const queryClient = useQueryClient();
  const pay = useDemoFn(recordPayment);

  const allowed = can("fees.view");
  const filter = useMemo(() => (status ? { status } : {}), [status]);
  const structures = useResource("feeStructures", {
    search: debouncedSearch,
    limit: 100,
    enabled: allowed && !isParent,
  });
  const studentFees = useResource("studentFees", {
    search: debouncedSearch,
    filter,
    limit: 200,
    enabled: allowed,
  });
  const payments = useResource("payments", {
    search: debouncedSearch,
    limit: 200,
    enabled: allowed,
  });
  const students = useResource("students", {
    limit: 500,
    enabled: can("students.view"),
  });
  const classes = useResource("classes", {
    limit: 100,
    enabled: can("classes.view"),
  });
  const saveStructure = useSaveRecord("feeStructures");
  const saveStudentFee = useSaveRecord("studentFees");
  const removeStructure = useDeleteRecord("feeStructures");

  const paymentMutation = useMutation({
    mutationFn: (values) =>
      pay({ data: { ...values } }),
    onSuccess: (payment) => {
      if (payment.status === "failed") toast.error("Demo payment declined; no balance was changed.");
      else toast.success("Demo payment recorded and applied to outstanding fees");
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      queryClient.invalidateQueries({ queryKey: ["summary", schoolId] });
      setPaymentDialog(null);
    },
    onError: (error) =>
      toast.error(error?.message || "Could not record the payment"),
  });

  const totals = useMemo(() => {
    const billed = studentFees.items.reduce(
      (sum, fee) => sum + Number(fee.amount || 0) - Number(fee.discount || 0),
      0,
    );
    const balance = studentFees.items.reduce(
      (sum, fee) => sum + Number(fee.balance || 0),
      0,
    );
    const collected = payments.items.reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
    return { billed, balance, collected };
  }, [studentFees.items, payments.items]);

  if (!allowed) return <AccessDenied module="fees and payments" />;

  const classOptions = classes.items.map((c) => ({
    value: c.id,
    label: c.name,
  }));
  const studentOptions = students.items.map((s) => ({
    value: s.id,
    label: `${fullName(s)} Â· ${s.class_name || "No class"}`,
  }));

  const structureFields = [
    {
      name: "name",
      label: "Fee name",
      required: true,
      placeholder: "First term tuition",
    },
    {
      name: "category",
      label: "Category",
      type: "select",
      options: FEE_CATEGORIES,
    },
    { name: "class_id", label: "Class", type: "select", options: classOptions },
    { name: "amount", label: "Amount (â‚¦)", type: "number", required: true },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["active", "archived"],
    },
  ];

  const handleStructure = async (values) => {
    if (!periodConfigured || !periodOpen) {
      toast.error("Select an open academic period before saving a fee structure.");
      return;
    }
    const payload = {
      ...values,
      amount: Number(values.amount || 0),
      class_name:
        classOptions.find((c) => c.value === values.class_id)?.label || "",
      session: academicContext?.session || "",
      term: academicContext?.term || "",
    };
    if (structureDialog?.record?.id) payload.id = structureDialog.record.id;
    await saveStructure.mutateAsync(payload);
    toast.success("Fee structure saved");
  };

  const handleBillClass = async (values) => {
    if (!periodConfigured || !periodOpen) {
      toast.error("Select an open academic period before billing a class.");
      return;
    }
    const structure = billing;
    const targets = students.items.filter(
      (s) => s.class_id === values.class_id,
    );
    if (!targets.length) {
      toast.error("No students in that class yet");
      return;
    }
    for (const student of targets) {
      await saveStudentFee.mutateAsync({
        student_id: student.id,
        student_name: fullName(student),
        class_id: student.class_id,
        class_name: student.class_name,
        fee_structure_id: structure.id,
        description: structure.name,
        amount: Number(structure.amount || 0),
        discount: 0,
        paid: 0,
        session: academicContext.session,
        term: academicContext.term,
      });
    }
    toast.success(
      `Billed ${targets.length} student${targets.length === 1 ? "" : "s"}`,
    );
    setBilling(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Finance"
        title={isParent ? "Fee statement" : "Fees & payments"}
        description={
          isParent
            ? "Fee records for the children linked to your account."
            : "Fee structures, student bills and payments recorded at the school office."
        }
        actions={
          can("fees.record_payment") ? (
            <Button
              disabled={!periodConfigured || !periodOpen}
              title={!periodOpen ? "Select an open academic period to record a payment" : undefined}
              onClick={() =>
                setPaymentDialog({ method: "Cash", paidOn: todayISO() })
              }
              className="gap-1.5"
            >
              <Banknote className="h-4 w-4" /> Record payment
            </Button>
          ) : null
        }
      />

      {periodConfigured ? <p className="text-xs font-medium text-muted-foreground">Showing {academicContext.session} · {academicContext.term}</p> : (
        <div className="sp-card p-4"><EmptyState title="No academic period configured" description="Configure an academic session and term before viewing or creating fee records." /></div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Billed</p>
          <p className="mt-1 font-heading text-xl font-bold text-slate-900">
            {naira(totals.billed)}
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Collected</p>
          <p className="mt-1 font-heading text-xl font-bold text-primary">
            {naira(totals.collected)}
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Outstanding</p>
          <p className="mt-1 font-heading text-xl font-bold text-red-600">
            {naira(totals.balance)}
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-9">
          {!isParent ? (
            <TabsTrigger value="structures" className="text-[12px]">
              Fee structures
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="fees" className="text-[12px]">
            Student fees
          </TabsTrigger>
          <TabsTrigger value="payments" className="text-[12px]">
            Payments
          </TabsTrigger>
        </TabsList>

        {!isParent ? (
          <TabsContent value="structures" className="mt-3">
            <div className="sp-card overflow-hidden">
              <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-center">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search fee structures"
                  className="sm:max-w-xs"
                />
                {can("fees.create") ? (
                  <Button
                    size="sm"
                    disabled={!periodConfigured || !periodOpen}
                    className="gap-1.5 sm:ml-auto"
                    onClick={() =>
                      setStructureDialog({
                        mode: "create",
                        record: { status: "active" },
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> New fee
                  </Button>
                ) : null}
              </div>
              <DataTable
                columns={[
                  {
                    key: "name",
                    label: "Fee",
                    render: (row) => (
                      <div>
                        <p className="font-semibold text-slate-900">
                          {row.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.category || "Other charges"} Â· {row.term || "â€”"}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: "class_name",
                    label: "Class",
                    render: (row) => row.class_name || "All classes",
                  },
                  {
                    key: "amount",
                    label: "Amount",
                    render: (row) => (
                      <span className="font-semibold">{naira(row.amount)}</span>
                    ),
                  },
                  { key: "session", label: "Session" },
                  {
                    key: "status",
                    label: "Status",
                    render: (row) => (
                      <StatusBadge status={row.status || "active"} />
                    ),
                  },
                  {
                    key: "actions",
                    label: "",
                    className: "text-right",
                    cellClassName: "text-right",
                    render: (row) => (
                      <div className="flex justify-end gap-1">
                        {can("fees.create") ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!periodConfigured || !periodOpen}
                            className="h-8 text-[11px]"
                            onClick={() => setBilling(row)}
                          >
                            Bill class
                          </Button>
                        ) : null}
                        {can("fees.delete") ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-600"
                            onClick={() => setToDelete(row)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    ),
                  },
                ]}
                rows={structures.items}
                loading={structures.isLoading}
                emptyTitle="No fee structures"
                emptyDescription="Create the fees this school charges, then bill a class in one step."
              />
            </div>
          </TabsContent>
        ) : null}

        <TabsContent value="fees" className="mt-3">
          <div className="sp-card overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search student fees"
                className="sm:max-w-xs"
              />
              <div className="sm:ml-auto">
                <FilterSelect
                  value={status}
                  onChange={setStatus}
                  options={["unpaid", "partial", "paid"]}
                  placeholder="All statuses"
                />
              </div>
            </div>
            <DataTable
              columns={[
                {
                  key: "student_name",
                  label: "Student",
                  render: (row) => (
                    <Link
                      to="/fees/$studentId"
                      params={{ studentId: row.student_id }}
                      className="font-semibold text-slate-900 hover:text-primary"
                    >
                      {row.student_name}
                    </Link>
                  ),
                },
                {
                  key: "class_name",
                  label: "Class",
                  render: (row) => row.class_name || "â€”",
                },
                {
                  key: "description",
                  label: "Fee",
                  render: (row) => row.description || "â€”",
                },
                {
                  key: "term",
                  label: "Term",
                  render: (row) => row.term || "â€”",
                },
                {
                  key: "amount",
                  label: "Billed",
                  render: (row) => naira(row.amount),
                },
                {
                  key: "paid",
                  label: "Paid",
                  render: (row) => naira(row.paid),
                },
                {
                  key: "balance",
                  label: "Balance",
                  render: (row) => (
                    <span className="font-semibold text-red-600">
                      {naira(row.balance)}
                    </span>
                  ),
                },
                {
                  key: "status",
                  label: "Status",
                  render: (row) => <StatusBadge status={row.status} />,
                },
              ]}
              rows={studentFees.items}
              loading={studentFees.isLoading}
              emptyTitle="No student fees billed"
              emptyDescription={
                isParent
                  ? "No fees have been billed for your children yet."
                  : "Bill a class from a fee structure to create student fee records."
              }
            />
          </div>
        </TabsContent>

        <TabsContent value="payments" className="mt-3">
          <div className="sp-card overflow-hidden">
            <div className="border-b border-border p-3">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search payments or reference"
                className="sm:max-w-xs"
              />
            </div>
            <DataTable
              columns={[
                {
                  key: "paid_on",
                  label: "Date",
                  render: (row) => shortDate(row.paid_on),
                },
                {
                  key: "student_name",
                  label: "Student",
                  render: (row) => (
                    <span className="font-semibold text-slate-900">
                      {row.student_name}
                    </span>
                  ),
                },
                {
                  key: "class_name",
                  label: "Class",
                  render: (row) => row.class_name || "â€”",
                },
                {
                  key: "amount",
                  label: "Amount",
                  render: (row) => (
                    <span className="font-semibold text-primary">
                      {naira(row.amount)}
                    </span>
                  ),
                },
                {
                  key: "method",
                  label: "Method",
                  render: (row) => row.method || "Cash",
                },
                {
                  key: "reference",
                  label: "Reference",
                  render: (row) => row.reference || "â€”",
                },
                {
                  key: "recorded_by",
                  label: "Recorded by",
                  render: (row) => row.recorded_by || "â€”",
                },
              ]}
              rows={payments.items}
              loading={payments.isLoading}
              emptyTitle="No payments recorded"
              emptyDescription="Record a payment at the school office; it is applied to outstanding fees automatically."
            />
          </div>
        </TabsContent>
      </Tabs>

      <RecordDialog
        open={Boolean(structureDialog)}
        onOpenChange={(open) => !open && setStructureDialog(null)}
        title={
          structureDialog?.mode === "edit" ? "Edit fee" : "New fee structure"
        }
        fields={structureFields}
        initialValues={structureDialog?.record}
        onSubmit={handleStructure}
        pending={saveStructure.isPending}
      />

      <RecordDialog
        open={Boolean(billing)}
        onOpenChange={(open) => !open && setBilling(null)}
        title={`Bill class Â· ${billing?.name || ""}`}
        description={`Each student in the class is billed ${naira(billing?.amount || 0)}.`}
        fields={[
          {
            name: "class_id",
            label: "Class",
            type: "select",
            options: classOptions,
            required: true,
          },
        ]}
        initialValues={{ class_id: billing?.class_id }}
        onSubmit={handleBillClass}
        pending={saveStudentFee.isPending}
        submitLabel="Bill students"
      />

      <RecordDialog
        open={Boolean(paymentDialog)}
        onOpenChange={(open) => !open && setPaymentDialog(null)}
        title="Record a payment"
        description="Simulated only. Enter reference DECLINE to demonstrate a declined payment; no money is charged."
        fields={[
          {
            name: "studentId",
            label: "Student",
            type: "select",
            required: true,
            options: studentOptions,
            span: "full",
          },
          {
            name: "amount",
            label: "Amount (â‚¦)",
            type: "number",
            required: true,
          },
          {
            name: "method",
            label: "Method",
            type: "select",
            options: ["Cash", "Transfer", "POS", "Cheque"],
          },
          { name: "paidOn", label: "Date paid", type: "date" },
          { name: "reference", label: "Reference" },
          { name: "note", label: "Note", span: "full" },
        ]}
        initialValues={paymentDialog}
        onSubmit={(values) =>
          paymentMutation.mutateAsync({
            ...values,
            amount: Number(values.amount || 0),
          })
        }
        pending={paymentMutation.isPending}
        submitLabel="Record payment"
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.name || "fee"}?`}
        description="Existing student bills are not removed, but new billing cannot use this fee."
        confirmLabel="Delete fee"
        destructive
        onConfirm={async () => {
          await removeStructure.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Wallet className="h-3.5 w-3.5" /> Payments are recorded at the school
        office. No online payment gateway is connected, so parents see
        statements rather than pay buttons.
      </p>
    </div>
  );
}


