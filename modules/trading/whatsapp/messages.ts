import { formatDate, rupees } from "../../../lib/format.ts";
import { billRef, type Bill } from "../bills/bill.ts";
import type { Lists, TradeContact } from "../lists.ts";
import { billMoney, receiptRef, settle, type Payment } from "../payments/payment.ts";

const day = (date: string) => formatDate(date, { day: "numeric", month: "short", year: "numeric" });
const write = (contact: TradeContact, business: Lists["business"], lines: string[]) => [`Hello ${contact.contact || contact.name},`, "", ...lines, "", business.name || "Joy Guru Trader"].join("\n");

/** What is pending in all, from the reader's side. */
export function balanceLine(contact: TradeContact, { bills, payments }: Lists) {
  const { due, advance } = settle(contact, bills, payments);
  if (advance) return `Advance with ${contact.kind === "customer" ? "us" : "you"}: ${rupees(advance)}`;
  if (!due) return "Nothing is pending on your account.";
  return `${contact.kind === "customer" ? "Total pending" : "Total we have to pay"}: ${rupees(due)}`;
}

/** Suggested words only. Staff read and change them before anything is sent. */
export function billMessage(bill: Bill, contact: TradeContact, lists: Lists, now: string) {
  const { total, paid, pending } = billMoney(lists.bills, lists.contacts, lists.payments, now).find(({ id }) => id === bill.id)!;
  const sale = bill.kind === "sale";
  return write(contact, lists.business, [
    sale ? `Your invoice ${billRef(bill)} dated ${day(bill.date)}:` : `We have entered your bill${bill.number ? ` ${bill.number}` : ""} dated ${day(bill.date)}:`,
    ...bill.items.map(({ bags, name, rate }) => `${bags} bags ${name} at ₹${Number.isInteger(rate) ? rate : rate.toFixed(2)}`),
    `Bill total: ${rupees(total)}`,
    ...(paid ? [`Paid: ${rupees(paid)}`] : []),
    ...(pending ? [`Pending on this bill: ${rupees(pending)}`] : []),
    ...(sale && pending && bill.due ? [`Please pay by ${day(bill.due)}`] : []),
    balanceLine(contact, lists),
  ]);
}

export const paymentMessage = (payment: Payment, contact: TradeContact, lists: Lists) =>
  write(contact, lists.business, [
    `${contact.kind === "customer" ? "We have received" : "We have paid you"} ${rupees(payment.amount)} on ${day(payment.date)} by ${payment.mode}${payment.reference ? `, reference ${payment.reference}` : ""} (${receiptRef(payment.id)}).`,
    balanceLine(contact, lists),
  ]);

/** The whole account: each bill with something left on it. */
export function balanceMessage(contact: TradeContact, lists: Lists) {
  const { bills, openingLeft } = settle(contact, lists.bills, lists.payments);
  const open = bills.filter(({ pending }) => pending);
  const shown = open.slice(0, 15);
  return write(contact, lists.business, [
    "Your account with us:",
    ...(openingLeft ? [`Opening balance: ${rupees(openingLeft)}`] : []),
    ...shown.map(({ bill, pending }) => `${bill.number || billRef(bill)}, ${day(bill.date)}: ${rupees(pending)} pending`),
    ...(open.length > shown.length ? [`and ${open.length - shown.length} more bills`] : []),
    balanceLine(contact, lists),
  ]);
}
