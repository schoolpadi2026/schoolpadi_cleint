import assert from "node:assert/strict";
import test from "node:test";
import { financePageFromSource, invoiceAsStudentFee, paymentAsLegacy } from "../src/lib/financeAdapter.js";

test("finance adapters preserve invoice balance, line description, currency and frontend statuses", () => {
  const invoice = invoiceAsStudentFee({ id: "inv-1", amount: "120.00", paid: "20.00", balance: "100.00", currency: "USD", status: "partially_paid", due_date: "2026-12-01", line_items: [{ description: "Tuition" }, { description: "Uniform" }] });
  assert.equal(invoice.description, "Tuition, Uniform");
  assert.equal(invoice.amount_due, "120.00");
  assert.equal(invoice.amount_paid, "20.00");
  assert.equal(invoice.balance, "100.00");
  assert.equal(invoice.currency, "USD");
  assert.equal(invoice.status, "partial");
});

test("payment adapter maps backend payment methods and preserves reversed status", () => {
  const payment = paymentAsLegacy({ payment_reference: "PAY-1", payment_date: "2026-10-01", method: "bank_transfer", amount: "9.50", currency: "GBP", status: "reversed" });
  assert.equal(payment.reference, "PAY-1");
  assert.equal(payment.paid_on, "2026-10-01");
  assert.equal(payment.method, "Bank transfer");
  assert.equal(payment.status, "reversed");
  assert.equal(payment.currency, "GBP");
});

test("finance source selection never mixes demo records into API mode", () => {
  const livePage = { items: [{ id: "live" }] };
  const demoPage = { items: [{ id: "demo" }] };
  assert.equal(financePageFromSource({ apiMode: true, livePage, demoPage }), livePage);
  assert.equal(financePageFromSource({ apiMode: false, livePage, demoPage }), demoPage);
  assert.equal(financePageFromSource({ apiMode: true, livePage: undefined, demoPage }), undefined);
});
