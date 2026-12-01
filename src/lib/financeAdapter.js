export function invoiceAsStudentFee(invoice) {
  return {
    ...invoice,
    description: invoice.line_items?.map((line) => line.description).join(", ") || "Invoice",
    amount: invoice.amount,
    amount_due: invoice.amount,
    amount_paid: invoice.paid,
    paid: invoice.paid,
    status: invoice.status === "partially_paid" ? "partial" : ["issued", "overdue"].includes(invoice.status) ? "unpaid" : invoice.status,
    due_date: invoice.due_date,
  };
}

export function paymentAsLegacy(payment) {
  return {
    ...payment,
    paid_on: payment.payment_date || payment.paid_on,
    reference: payment.payment_reference || payment.reference,
    recorded_by: payment.recorded_by || "School office",
    method: ({ cash: "Cash", bank_transfer: "Bank transfer", pos: "POS", other: "Other" })[payment.method] || payment.method,
  };
}

export function financePageFromSource({ apiMode, livePage, demoPage }) {
  return apiMode ? livePage : demoPage;
}
