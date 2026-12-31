import assert from "node:assert/strict";
import { test } from "node:test";
import { dealsOf, saleLines } from "./bills/lots.ts";
import { cyclesOf, historyOf } from "./ledger/history.ts";
import { cycleOf, inWords, readBill, seriesOf, totals, type Bill } from "./bills/bill.ts";
import type { Lists, TradeContact } from "./lists.ts";
import { billMoney, paymentsOn, settle, statement } from "./payments/payment.ts";
import { report } from "./reports/report.ts";
import { NO_BUSINESS } from "./settings/business.ts";
import { readTemplate, type Template } from "../whatsapp/template.ts";
import { letters, outgoing, reminders, RULES } from "./whatsapp/message.ts";

const item = (bags: number, rate: number, gst = 18) => ({ productId: 1, name: "PPC", hsn: "2523", gst, bags, rate });
const contact = (id: number, kind: TradeContact["kind"], opening = 0, gstin = ""): TradeContact => ({ id, kind, type: kind === "customer" ? "Retailer" : "", opening, gstin, name: `C${id}`, contact: "", phone: "9876543210", city: "Burdwan", address: "", active: true });
const bill = (id: number, contactId: number, date: string, bags: number, more: Partial<Bill> = {}): Bill => ({ id, kind: "sale", contactId, date, due: "", gst: false, igst: false, number: `INV/26-27/00${id}`, vehicle: "", freight: 0, note: "", cancelled: false, items: [item(bags, 100)], ...more });
const pay = (id: number, contactId: number, amount: number, date = "2026-12-20") => ({ id, date, contactId, amount, mode: "Cash", reference: "" });

test("GST is split in two within the state, whole between states, and left out when off", () => {
  const at = (gst: boolean, igst: boolean) => totals({ items: [item(3, 333.33), item(1, 100, 5)], freight: 50, gst, igst });
  // 999.99 + 50 freight at 18%, 100 at 5%
  assert.deepEqual(at(true, false), { lines: [999.99, 100], taxable: 1149.99, taxes: [{ rate: 18, taxable: 1049.99, tax: 189 }, { rate: 5, taxable: 100, tax: 5 }], tax: 194, roundOff: 0.01, total: 1344 });
  assert.equal(at(true, true).tax, 194);
  assert.deepEqual([at(false, false).tax, at(false, false).total, at(false, false).roundOff], [0, 1150, 0.01]);
});

test("one payment clears the opening balance, then the oldest bills, and the rest is an advance", () => {
  const who = contact(1, "customer", 500);
  const bills = [bill(1, 1, "2026-12-10", 20), bill(2, 1, "2026-12-05", 10, { due: "2026-12-15" }), bill(3, 1, "2026-12-01", 99, { cancelled: true })];
  const at = (amount: number) => billMoney(bills, [who], amount ? [pay(1, 1, amount)] : [], "2026-12-26").map(({ pending, state }) => [pending, state]);
  assert.deepEqual(at(0), [[2000, "Pending"], [1000, "Overdue"], [0, "Cancelled"]]);
  assert.deepEqual(at(1700), [[1800, "Part paid"], [0, "Paid"], [0, "Cancelled"]]);
  assert.deepEqual([settle(who, bills, [pay(1, 1, 300)]).openingLeft, settle(who, bills, [pay(1, 1, 4000)]).advance, settle(who, bills, [pay(1, 1, 4000)]).due], [200, 500, 0]);
  assert.deepEqual(statement(who, bills, [pay(1, 1, 1700)]).map(({ balance }) => balance), [500, 1500, 3500, 1800]);
});

test("a bill's payment history adds up to what is paid on it", () => {
  const who = contact(1, "customer", 500);
  const bills = [bill(1, 1, "2026-12-10", 20), bill(2, 1, "2026-12-05", 10), bill(3, 1, "2026-12-01", 99, { cancelled: true })];
  // The second is reversed by the third, and the last is entered late with an earlier date
  const payments = [pay(1, 1, 1700, "2026-12-20"), pay(2, 1, 900, "2026-12-21"), { ...pay(3, 1, -900, "2026-12-22"), reverses: 2 }, pay(4, 1, 5000, "2026-12-23"), pay(5, 1, 700, "2026-12-19"), pay(6, 2, 800)];
  const on = (id: number) => paymentsOn(bills[id - 1], who, bills, payments).map(({ id, used, left }) => [id, used, left]);
  assert.deepEqual([on(1), on(2), on(3)], [[[1, 900, 1100], [4, 1100, 0]], [[5, 200, 800], [1, 800, 0]], []]);
  for (const { id, paid } of billMoney(bills, [who], payments, "2026-12-26")) assert.equal(on(id).reduce((sum, [, used]) => sum + used, 0), paid);
});

test("a bill is checked, and keeps its series", () => {
  const lists: Lists = { contacts: [contact(1, "customer", 0, "20AAAAA0000A1Z5"), contact(2, "supplier")], products: [{ id: 1, name: "PPC", hsn: "2523", gst: 18, active: true }], bills: [], payments: [], business: { ...NO_BUSINESS, gstin: "19AAAAA0000A1Z5" }, templates: [] };
  const form = { contactId: "1", date: "2026-12-26", gst: "yes", productId: "1", bags: "1,000", rate: "342.50" };
  const read = (more: object, current?: Bill) => readBill({ ...form, ...more }, "sale", lists, "2026-12-26", current);
  const { bill: good, errors } = read({});
  assert.deepEqual([errors, good.igst, good.items[0].bags, good.items[0].rate], [{}, true, 1000, 342.5]);
  assert.deepEqual(Object.keys(read({ contactId: "2", date: "2026-12-27", due: "2026-12-01", productId2: "", bags2: "0", rate2: "1.234" }).errors), ["contactId", "date", "due", "productId2", "bags2", "rate2"]);
  assert.deepEqual(Object.keys(read({ date: "2026-03-31" }, { ...bill(1, 1, "2026-12-01", 1), gst: false }).errors), ["gst", "date"]);
  assert.deepEqual([seriesOf(true, "2027-03-31"), seriesOf(false, "2027-04-01")], ["GST/26-27", "INV/27-28"]);
  assert.deepEqual([inWords(0), inWords(125040), inWords(20000019)], ["Zero", "One Lakh Twenty Five Thousand Forty", "Two Crore Nineteen"]);
});

test("with GST turned off, only a bill that already has it can keep it", () => {
  const lists: Lists = { contacts: [contact(1, "customer")], products: [{ id: 1, name: "PPC", hsn: "2523", gst: 18, active: true }], bills: [], payments: [], business: { ...NO_BUSINESS, gstin: "19AAAAA0000A1Z5", gstOn: false }, templates: [] };
  const bad = (gst: string, current?: Bill) => Object.keys(readBill({ contactId: "1", date: "2026-12-26", gst, productId: "1", bags: "1", rate: "300" }, "sale", lists, "2026-12-26", current).errors);
  assert.deepEqual([bad("no"), bad("yes"), bad("yes", bill(1, 1, "2026-12-26", 1, { gst: true }))], [[], ["gst"], []]);
});

test("the report leaves out GST and cancelled bills", () => {
  const lists: Lists = {
    contacts: [contact(1, "customer"), contact(2, "supplier")],
    products: [{ id: 1, name: "PPC", hsn: "2523", gst: 18, active: true }],
    bills: [bill(1, 1, "2026-12-10", 20, { gst: true }), bill(2, 2, "2026-12-05", 15, { kind: "purchase" }), bill(3, 1, "2026-12-11", 50, { cancelled: true })],
    payments: [pay(1, 1, 360), pay(2, 2, 1600)],
    business: NO_BUSINESS, templates: [],
  };
  const found = report(lists, "2026-12-01", "2026-12-31");
  assert.deepEqual(found.totals, { sales: 2000, purchases: 1500, margin: 500, received: 360, paid: 1600, toReceive: 2000, toPay: 0 });
  assert.deepEqual(found.products, [{ id: 1, name: "PPC", soldBags: 20, sold: 2000, boughtBags: 15, bought: 1500 }]);
});

test("a sale, a payment and a pending bill each message the right side, once", () => {
  const template = (event: string, recipient: string, message: string, more: Partial<Template> = {}): Template => ({ id: 1, name: event, event, recipient, phone: "", days: 0, time: "", message, active: true, ...more });
  const NOW = "2026-12-20";
  const lists: Lists = {
    contacts: [contact(1, "customer", 500), contact(2, "supplier")], products: [], bills: [], payments: [], business: NO_BUSINESS,
    templates: [template("sale", "customer", "{bill} {total} {balance}"), template("received", "customer", "{amount} {balance}"), template("paid", "supplier", "{amount} {balance}"), template("purchase", "supplier", "off", { active: false })],
  };
  const sent = (more: Partial<Lists>, from = lists) => outgoing(from, { ...from, ...more }, NOW).map(({ contactId, text }) => [contactId, text]);
  const sale = bill(1, 1, NOW, 10);
  assert.deepEqual(sent({ bills: [sale] }), [[1, "INV/26-27/001 ₹1,000 Total pending: ₹1,500"]]);
  assert.deepEqual(sent({ bills: [sale], payments: [pay(1, 1, 700, NOW)] }).length, 1); // paid on the spot
  assert.deepEqual(sent({ payments: [pay(1, 1, 700, NOW)] }), [[1, "₹700 Advance with us: ₹200"]]);
  assert.deepEqual(sent({ payments: [pay(1, 2, 700, NOW)] }), [[2, "₹700 Advance with you: ₹700"]]);
  assert.deepEqual([sent({ bills: [{ ...sale, kind: "purchase", contactId: 2 }] }), sent({ bills: [bill(1, 1, "2026-12-10", 10)] }), sent({ payments: [{ ...pay(2, 1, -5, NOW), reverses: 1 }] })], [[], [], []]); // off, old, reversed
  const had = { ...lists, bills: [sale] };
  assert.deepEqual(sent({ bills: [{ ...sale, cancelled: true }] }, had), []);

  const due = (now: string, more: Partial<Lists> = {}) => reminders({ ...lists, bills: [{ ...sale, due: "2026-12-25" }], templates: [template("pending", "customer", "{pending}", { days: 2, time: "10:00" })], ...more }, now, "10:00").map(({ text }) => text);
  assert.deepEqual([due("2026-12-26"), due("2026-12-27"), due("2027-01-05"), due("2026-12-27", { payments: [pay(1, 1, 1500)] })], [[], ["₹1,000"], [], []]);

  const bad = (form: Record<string, string>) => Object.keys(readTemplate({ name: "New", event: "sale", recipient: "customer", message: "{bill}", ...form }, [], RULES).errors);
  assert.deepEqual([bad({}), bad({ recipient: "supplier" }), bad({ event: "received" }), bad({ event: "manual", message: "{balance}" })], [[], ["recipient"], ["message"], []]);
  assert.deepEqual(letters(template("manual", "supplier", "Hi"), { contact: lists.contacts[0] }, lists, NOW), []);
});

test("bags on a sale come from a purchase that still has them, and show both prices", () => {
  const bought = bill(1, 2, "2026-12-05", 100, { kind: "purchase", items: [item(60, 300), item(40, 310)] }); // 304 a bag
  const taken = (id: number, bags: number, more: Partial<Bill> = {}) => bill(id, 1, "2026-12-10", 0, { items: [{ ...item(bags, 350), purchaseId: 1 }], ...more });
  const bills = [bought, taken(2, 30), taken(3, 50, { cancelled: true }), bill(4, 1, "2026-12-11", 5)];
  assert.deepEqual(dealsOf(bills).map(({ sale, bags, rate, profit, lot }) => [sale?.id, bags, lot.rate, rate, profit]), [[2, 30, 304, 350, 1380], [undefined, 70, 304, 0, 0]]);

  const lists: Lists = { contacts: [contact(1, "customer"), contact(2, "supplier")], products: [{ id: 1, name: "PPC", hsn: "2523", gst: 18, active: true }, { id: 2, name: "OPC", hsn: "2523", gst: 18, active: true }], bills, payments: [], business: NO_BUSINESS, templates: [] };
  const sell = (more: object, current?: Bill) => readBill({ contactId: "1", date: "2026-12-12", productId: "1", bags: "70", rate: "350", purchaseId: "1", ...more }, "sale", lists, "2026-12-26", current);
  assert.deepEqual([sell({}).errors, sell({}).bill.items[0].purchaseId, sell({ purchaseId: "" }).bill.items[0].purchaseId], [{}, 1, undefined]);
  const bad = (more: object, current?: Bill) => Object.keys(sell(more, current).errors);
  assert.deepEqual([bad({ bags: "71" }), bad({ bags: "100" }, bills[1]), bad({ bags: "40", productId2: "1", bags2: "31", rate2: "350", purchaseId2: "1" })], [["bags"], [], ["bags2"]]);
  assert.deepEqual([bad({ productId: "2" }), bad({ purchaseId: "4" }), bad({ date: "2026-12-04" })], [["purchaseId"], ["purchaseId"], ["purchaseId"]]);

  assert.deepEqual([bills[0], bills[1], bills[3]].map(cycleOf), ["CY-1", "CY-1", ""]);
  const fresh = { contactId: "", name: "New Stores", type: "Retailer", phone: "9876543210", city: "Burdwan" };
  assert.deepEqual([sell(fresh).errors, sell(fresh).customer?.name, sell({}).customer], [{}, "New Stores", undefined]);
  assert.deepEqual([bad({ ...fresh, name: " " }), bad({ ...fresh, name: "c1" }), bad({ ...fresh, phone: "", city: "" })], [["contactId"], ["name"], ["phone", "city"]]);

  const change = (more: object) => Object.keys(readBill({ contactId: "2", date: "2026-12-05", productId: "1", bags: "30", rate: "300", ...more }, "purchase", lists, "2026-12-26", bought).errors);
  assert.deepEqual([change({}), change({ bags: "29" }), change({ productId: "2" }), change({ date: "2026-12-11" })], [[], ["bags"], ["productId"], ["date"]]);
});

test("the history of a bill has both sides, with every payment", () => {
  const bills = [
    bill(1, 2, "2026-12-05", 100, { kind: "purchase", items: [item(100, 300)] }),
    bill(2, 1, "2026-12-10", 0, { items: [{ ...item(30, 350), purchaseId: 1 }, item(10, 360)] }),
    bill(3, 3, "2026-12-11", 0, { items: [{ ...item(20, 340), purchaseId: 1 }] }),
  ];
  const lists = { bills, contacts: [contact(1, "customer"), contact(2, "supplier"), contact(3, "customer")], payments: [pay(1, 2, 5000, "2026-12-05"), pay(2, 1, 14100, "2026-12-12"), pay(3, 3, 800, "2026-12-13")] };
  const steps = (at: number) => historyOf(bills[at], lists).map(({ what, bill: { id }, billed, paid, left }) => [what, id, billed || paid, left]);
  assert.deepEqual(steps(0), [["Bought", 1, 30000, 30000], ["Paid", 1, 5000, 25000], ["Sold", 2, 14100, 14100], ["Sold", 3, 6800, 6800], ["Received", 2, 14100, 0], ["Received", 3, 800, 6000]]);
  assert.deepEqual(steps(2), [["Bought", 1, 30000, 30000], ["Paid", 1, 5000, 25000], ["Sold", 3, 6800, 6800], ["Received", 3, 800, 6000]]);
  assert.equal(historyOf(bills[2], lists)[0].goods, "20 bags PPC at ₹300.00, from a bill of 100 bags");
  // 10 of the 40 bags on sale 2 have no purchase, so its ₹14,100 is shared between two rows
  const cycles = (paid: typeof lists.payments, of = bills) => cyclesOf(billMoney(of, lists.contacts, paid, "2026-12-26")).map(({ id, sales, sold, sale, receive, profit, state }) => [id, sales.length, sold, sale, receive, profit, state]);
  assert.deepEqual(cycles(lists.payments), [[2, 1, 10, 3600, 0, 0, "No purchase"], [1, 2, 50, 17300, 6000, 2300, "To sell"]]);
  const whole = [bills[0], bill(4, 1, "2026-12-12", 0, { items: [{ ...item(100, 350), purchaseId: 1 }] })];
  assert.deepEqual([cycles([pay(1, 2, 30000)], whole)[0].at(-1), cycles([pay(1, 2, 30000), pay(2, 1, 35000)], whole)[0].at(-1)], ["Payment pending", "Complete"]);
  assert.deepEqual(saleLines(bills).map(({ sale, lot, profit }) => [sale.id, lot?.purchase.id, profit]), [[3, 1, 800], [2, 1, 1500], [2, undefined, 0]]);
});
