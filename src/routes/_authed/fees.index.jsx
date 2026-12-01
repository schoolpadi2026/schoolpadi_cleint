import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Plus, Receipt, Trash2, Undo2, Wallet } from "lucide-react";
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
import { generateClassInvoices, listFinanceCategories, financeSettings, financeSummary, recordPayment, reversePaymentRecord } from "@/lib/schoolService";
import { isApiAuth } from "@/lib/authApi";
import {
  FEE_CATEGORIES,
  fullName,
  shortDate,
  todayISO,
} from "@/lib/format";

export const Route = createFileRoute("/_authed/fees/")({
  head: () => ({ meta: [{ title: "Fees & payments Â· SchoolPadi" }] }),
  component: FeesPage,
});

function FeesPage() {
  const apiMode = isApiAuth();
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
  const [reversalDialog, setReversalDialog] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const debouncedSearch = useDebounced(search);
  const queryClient = useQueryClient();
  const pay = useDemoFn(recordPayment);
  const financeConfig = useQuery({ queryKey: ["finance-settings", schoolId], queryFn: financeSettings, enabled: apiMode && Boolean(schoolId) });
  const feeCategories = useQuery({ queryKey: ["finance-categories", schoolId], queryFn: listFinanceCategories, enabled: apiMode && Boolean(schoolId) });
  const currency = financeConfig.data?.currency || "NGN";
  const money = (amount) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount || 0));

  const allowed = can("fees.view");
  const periodFilter = useMemo(() => ({ ...(academicContext?.sessionId ? { academic_session_id: academicContext.sessionId } : {}), ...(academicContext?.termId ? { academic_term_id: academicContext.termId } : {}) }), [academicContext?.sessionId, academicContext?.termId]);
  const filter = useMemo(() => ({ ...periodFilter, ...(status ? { status } : {}) }), [periodFilter, status]);
  const financeTotals = useQuery({ queryKey: ["finance-summary", schoolId, academicContext?.sessionId, academicContext?.termId], queryFn: () => financeSummary(periodFilter), enabled: apiMode && allowed && Boolean(schoolId) });
  const structures = useResource("feeStructures", {
    search: debouncedSearch,
    filter: periodFilter,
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
    filter: periodFilter,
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
      if (!apiMode && payment.status === "failed") toast.error("Demo payment declined; no balance was changed.");
      else toast.success(apiMode ? "Payment recorded and allocated to outstanding invoices" : "Demo payment recorded and applied to outstanding fees");
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      queryClient.invalidateQueries({ queryKey: ["summary", schoolId] });
      queryClient.invalidateQueries({ queryKey: ["finance-summary", schoolId] });
      setPaymentDialog(null);
    },
    onError: (error) =>
      toast.error(error?.message || "Could not record the payment"),
  });
  const reversalMutation = useMutation({
    mutationFn: ({ paymentId, reason }) => reversePaymentRecord({ paymentId, reason }),
    onSuccess: async () => {
      toast.success("Payment reversed and invoice allocations updated");
      await queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      await queryClient.invalidateQueries({ queryKey: ["summary", schoolId] });
      await queryClient.invalidateQueries({ queryKey: ["finance-summary", schoolId] });
      setReversalDialog(null);
    },
    onError: (error) => toast.error(error?.message || "Could not reverse payment"),
  });

  const totals = useMemo(() => {
    if (apiMode) return { billed: financeTotals.data?.total_invoiced || "0.00", balance: financeTotals.data?.outstanding || "0.00", collected: financeTotals.data?.total_collected || "0.00" };
    const billed = studentFees.items.reduce(
      (sum, fee) => sum + (["cancelled", "draft"].includes(fee.status) ? 0 : Number(fee.amount || 0) - Number(fee.discount || 0)),
      0,
    );
    const balance = studentFees.items.reduce(
      (sum, fee) => sum + (["cancelled", "draft"].includes(fee.status) ? 0 : Number(fee.balance || 0)),
      0,
    );
    const collected = payments.items.reduce(
      (sum, p) => sum + (p.status === "reversed" ? 0 : Number(p.amount || 0)),
      0,
    );
    return { billed, balance, collected };
  }, [apiMode, financeTotals.data, studentFees.items, payments.items]);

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
      options: apiMode ? (feeCategories.data || []).filter((item) => item.status === "active").map((item) => ({ value: item.name, label: item.name })) : FEE_CATEGORIES,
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
    if (!apiMode && !targets.length) {
      toast.error("No students in that class yet");
      return;
    }
    let billedCount = targets.length;
    if (apiMode) {
      const result = await generateClassInvoices({ classId: values.class_id, feeStructureId: structure.id, dueDate: values.due_date });
      billedCount = result?.count || 0;
    } else for (const student of targets) {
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
      `Billed ${billedCount} student${billedCount === 1 ? "" : "s"}`,
    );
    queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
    queryClient.invalidateQueries({ queryKey: ["summary", schoolId] });
    queryClient.invalidateQueries({ queryKey: ["finance-summary", schoolId] });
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
                setPaymentDialog({ method: "Cash", paidOn: todayISO(), idempotencyKey: globalThis.crypto.randomUUID() })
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
            {money(totals.billed)}
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Collected</p>
          <p className="mt-1 font-heading text-xl font-bold text-primary">
            {money(totals.collected)}
          </p>
        </div>
        <div className="sp-card p-4">
          <p className="sp-eyebrow">Outstanding</p>
          <p className="mt-1 font-heading text-xl font-bold text-red-600">
            {money(totals.balance)}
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
                {can("fees.manage_structures") || can("fees.create") ? (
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
                      <span className="font-semibold">{money(row.amount)}</span>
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
                        {can("fees.manage_structures") || can("fees.create") ? (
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
                        {can("fees.manage_structures") || can("fees.delete") ? (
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
                  render: (row) => money(row.amount),
                },
                {
                  key: "paid",
                  label: "Paid",
                  render: (row) => money(row.paid),
                },
                {
                  key: "balance",
                  label: "Balance",
                  render: (row) => (
                    <span className="font-semibold text-red-600">
                      {money(row.balance)}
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
                      {money(row.amount)}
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
                  key: "status",
                  label: "Status",
                  render: (row) => <StatusBadge status={row.status || "recorded"} />,
                },
                ...(apiMode && can("fees.reverse_payment") ? [{
                  key: "actions",
                  label: "",
                  className: "text-right",
                  cellClassName: "text-right",
                  render: (row) => row.status === "recorded" ? <Button variant="outline" size="sm" className="h-8 gap-1 text-[11px]" onClick={() => setReversalDialog({ payment: row })}><Undo2 className="h-3 w-3" /> Reverse</Button> : null,
                }] : []),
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
        description={`Each student in the class is billed ${money(billing?.amount || 0)}.`}
        fields={[
          {
            name: "class_id",
            label: "Class",
            type: "select",
            options: classOptions,
            required: true,
          },
          { name: "due_date", label: "Due date", type: "date", required: true },
        ]}
        initialValues={{ class_id: billing?.class_id, due_date: billing?.effective_to || todayISO() }}
        onSubmit={handleBillClass}
        pending={saveStudentFee.isPending}
        submitLabel="Bill students"
      />

      <RecordDialog
        open={Boolean(paymentDialog)}
        onOpenChange={(open) => !open && setPaymentDialog(null)}
        title="Record a payment"
        description={apiMode ? "Record a payment received by the school. It will be allocated to the student's oldest outstanding invoices." : "Simulated only. Enter reference DECLINE to demonstrate a declined payment; no money is charged."}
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
            label: `Amount (${currency})`,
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

      <RecordDialog
        open={Boolean(reversalDialog)}
        onOpenChange={(open) => !open && setReversalDialog(null)}
        title="Reverse payment"
        description={`Reverse payment ${reversalDialog?.payment?.reference || ""}. Its invoice allocations will be reversed and the reason retained in the audit history.`}
        fields={[{ name: "reason", label: "Reason for reversal", type: "textarea", required: true }]}
        onSubmit={({ reason }) => reversalMutation.mutateAsync({ paymentId: reversalDialog.payment.id, reason })}
        pending={reversalMutation.isPending}
        submitLabel="Reverse payment"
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


