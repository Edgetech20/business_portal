import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { test } from "node:test";
import { NO_BUSINESS } from "../../../modules/trading/settings/business.ts";
import type { PrismaClient } from "../../generated/client.ts";
import { invoiceFor, richLines } from "./invoice-pdf.ts";

test("formatted terms become plain numbered lines", () => {
  assert.deepEqual(richLines("<p>A &amp; B</p><ol><li><b>One:</b> x</li><li><p>Two</p></li></ol><ul><li>Dot</li></ul>"), ["A & B", "1. One: x", "2. Two", "• Dot"]);
});

test("the invoice goes only to the customer of the sale", async () => {
  const date = new Date("2026-12-20");
  const contact = { opening: 0, gstin: "19ABCDE1234F1Z5", contact: "", city: "Burdwan", address: "12 GT Road", active: true };
  const item = { productId: 1, name: "UltraTech PPC Cement", hsn: "2523", gst: 18, bags: 120, rate: 345.5, purchaseId: null };
  const bill = { contactId: 1, date, due: new Date("2027-01-10"), gst: true, igst: false, vehicle: "WB41A1234", freight: 1500, note: "Deliver before noon ₹", cancelled: false, items: [item, { ...item, name: "ACC Gold", bags: 40 }] };
  const many = (rows: object[]) => ({ findMany: async () => rows });
  const db = {
    tradeContact: many([{ id: 1, kind: "customer", name: "Maa Tara Traders", phone: "9876543210", ...contact }, { id: 2, kind: "supplier", name: "S", phone: "9876543211", ...contact }]),
    tradeProduct: many([]),
    tradeBill: many([{ ...bill, id: 7, kind: "sale", number: "GST/26-27/001" }, { ...bill, id: 9, kind: "sale", number: "GST/26-27/002" }, { ...bill, id: 8, kind: "purchase", number: "X1", contactId: 2 }]),
    tradePayment: many([[1, 20000], [2, 60000], [3, 500000], [4, 100]].map(([id, amount]) => ({ id, contactId: 1, amount, date, mode: "Cash", reference: "", reversesId: null }))),
    tradeBusiness: { findUnique: async () => ({ ...NO_BUSINESS, name: "Joy Guru Trader", address: "Burdwan, West Bengal", phone: "9000000000", gstin: "19ABCDE1234F1Z5", bank: "SBI Burdwan", account: "123456789", ifsc: "SBIN0000001", upi: "shop@sbi" }) },
    whatsappTemplate: many([]),
  } as unknown as PrismaClient;
  const to = { contactId: 1, billId: null, phone: "9876543210" };
  const file = await invoiceFor(db, { ...to, billId: 7, about: "GST/26-27/001" });
  assert.deepEqual([file?.name, file?.data.subarray(0, 5).toString()], ["Invoice GST-26-27-001.pdf", "%PDF-"]);
  // A payment brings the invoices it went towards: the first, both, the second, and none for an advance
  const paid = await Promise.all([1, 2, 3, 4].map((id) => invoiceFor(db, { ...to, about: `TP-000${id}` })));
  assert.deepEqual(paid.map((one) => one?.name), ["Invoice GST-26-27-001.pdf", "Invoices TP-0002.pdf", "Invoice GST-26-27-002.pdf", undefined]);
  assert.equal(paid[1]!.data.toString("latin1").match(/\/Type \/Page\b/g)?.length, 2);
  if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT, paid[1]!.data); // to look at it
  for (const other of [{ ...to, billId: 7, phone: "9000011111", about: "" }, { billId: 8, contactId: 2, phone: "9876543211", about: "PB-8" }, { ...to, about: "Maa Tara Traders" }, { ...to, phone: "9000011111", about: "TP-0001" }]) assert.equal(await invoiceFor(db, other), undefined);
});
