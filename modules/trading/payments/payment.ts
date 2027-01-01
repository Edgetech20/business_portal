import type { Errors } from "../../transport/contact.ts";
import { MODES } from "../../transport/ledger/ledger.ts";
import { billRef, totalOf, type Bill } from "../bills/bill.ts";
import { readRupees } from "../contacts/contact.ts";
import type { TradeContact } from "../lists.ts";

/** Money from a customer or to a supplier, as one sum. A wrong entry is reversed by an equal negative one, or deleted. */
export type Payment = { id: number; date: string; contactId: number; amount: number; mode: string; reference: string; /** The entry this one cancels. */ reverses?: number };
export const receiptRef = (id: number) => `TP-${String(id).padStart(4, "0")}`;
const sum = <Row>(rows: Row[], amount: (row: Row) => number) => rows.reduce((total, row) => total + amount(row), 0);
const oldest = (a: { date: string; id: number }, b: { date: string; id: number }) => a.date.localeCompare(b.date) || a.id - b.id;

/** What one customer or supplier was billed and has paid. Payments clear the opening balance, then the oldest bill, and so on. */
export function settle({ id, opening }: Pick<TradeContact, "id" | "opening">, bills: Bill[], payments: Payment[]) {
  const own = bills.filter(({ contactId, cancelled }) => contactId === id && !cancelled).sort(oldest);
  const paid = sum(payments.filter(({ contactId }) => contactId === id), ({ amount }) => amount);
  let left = Math.max(0, paid - opening);
  const open = own.map((bill) => {
    const total = totalOf(bill);
    const cleared = Math.min(left, total);
    left -= cleared;
    return { bill, total, paid: cleared, pending: total - cleared };
  });
  const billed = sum(open, ({ total }) => total);
  const balance = opening + billed - paid;
  return { opening, openingLeft: Math.max(0, opening - paid), billed, paid, bills: open, /** Below zero when they have paid ahead. */ balance, due: Math.max(0, balance), advance: Math.max(0, -balance) };
}

export type State = "Paid" | "Part paid" | "Pending" | "Overdue" | "Cancelled";
export type BillMoney = Bill & { total: number; paid: number; pending: number; state: State };

/** Every bill with what is paid and pending on it. */
export function billMoney(bills: Bill[], contacts: TradeContact[], payments: Payment[], now: string): BillMoney[] {
  const found = new Map(contacts.flatMap((one) => settle(one, bills, payments).bills.map(({ bill, ...money }) => [bill.id, money] as const)));
  return bills.map((bill) => {
    const { total, paid, pending } = found.get(bill.id) ?? { total: totalOf(bill), paid: 0, pending: 0 };
    const state: State = bill.cancelled ? "Cancelled" : !pending ? "Paid" : bill.due && bill.due < now ? "Overdue" : paid ? "Part paid" : "Pending";
    return { ...bill, total, paid, pending, state };
  });
}

/** The payments that went towards one bill, oldest first: how much of each, and what was left to pay after it. Reversed payments are left out, with their reversals. */
export function paymentsOn(bill: Bill, contact: Pick<TradeContact, "id" | "opening">, bills: Bill[], payments: Payment[]) {
  const open = settle(contact, bills, []).bills;
  const at = open.findIndex((one) => one.bill.id === bill.id);
  if (at < 0) return [];
  const { total } = open[at];
  const before = contact.opening + sum(open.slice(0, at), (one) => one.total);
  let given = 0;
  let cleared = 0;
  return payments.filter((one) => one.contactId === contact.id && canReverse(one, payments)).sort(oldest).flatMap((payment) => {
    given += payment.amount;
    const now = Math.min(total, Math.max(0, given - before));
    const used = now - cleared;
    cleared = now;
    return used ? [{ id: payment.id, payment, used, left: total - now }] : [];
  });
}

/** The bills one payment went towards, oldest first. None when it cleared only the opening balance or is an advance. */
export const billsPaidBy = (payment: Payment, contact: Pick<TradeContact, "id" | "opening">, bills: Bill[], payments: Payment[]) =>
  settle(contact, bills, []).bills.map(({ bill }) => bill).filter((bill) => paymentsOn(bill, contact, bills, payments).some(({ id }) => id === payment.id));

export type Entry = { id: number; date: string; title: string; detail: string; billed: number; paid: number; balance: number; bill?: Bill; payment?: Payment };
/** Every entry for one customer or supplier, oldest first, with the balance after each. */
export function statement(contact: Pick<TradeContact, "id" | "opening">, bills: Bill[], payments: Payment[]): Entry[] {
  const entries: Omit<Entry, "id" | "balance">[] = [
    ...bills.filter(({ contactId, cancelled }) => contactId === contact.id && !cancelled).sort(oldest).map((bill) => ({
      date: bill.date,
      title: billRef(bill),
      detail: bill.items.map(({ bags, name }) => `${bags} bags ${name}`).join(", "),
      billed: totalOf(bill),
      paid: 0,
      bill,
    })),
    ...payments.filter(({ contactId }) => contactId === contact.id).sort((a, b) => a.id - b.id).map((payment) => ({
      date: payment.date,
      title: receiptRef(payment.id),
      detail: payment.reverses ? `Reversal of ${receiptRef(payment.reverses)}` : [payment.mode, payment.reference].filter(Boolean).join(", "),
      billed: 0,
      paid: payment.amount,
      payment,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date)); // keeps bills before payments on the same day
  let balance = contact.opening;
  return [{ date: "", title: "Opening balance", detail: "", billed: contact.opening, paid: 0 }, ...entries].map((entry, i) => {
    if (i) balance += entry.billed - entry.paid;
    return { ...entry, id: i + 1, balance };
  });
}

export function readTradePayment(form: Record<string, string>, now: string) {
  const errors: Errors = {};
  const payment = { date: form.date ?? "", amount: readRupees(form.amount), mode: form.mode ?? "", reference: (form.reference ?? "").trim().replace(/\s+/g, " ") };
  if (!Number.isInteger(payment.amount) || payment.amount <= 0) errors.amount = "Enter a whole amount in rupees.";
  if (!MODES.includes(payment.mode)) errors.mode = "Choose how it was paid.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payment.date)) errors.date = "Enter the date.";
  else if (payment.date > now) errors.date = "The date cannot be in the future.";
  return { payment, errors };
}
/** A payment can be reversed once, and a reversal cannot be reversed. */
export const canReverse = (payment: Payment, payments: Payment[]) => !payment.reverses && !payments.some(({ reverses }) => reverses === payment.id);
