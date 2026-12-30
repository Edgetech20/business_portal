import { formatDate, rupees } from "../../../lib/format.ts";
import { fill, isDue, isRecent, OTHER, REMINDER, type Letter, type Outgoing, type Rules, type Template } from "../../whatsapp/template.ts";
import { billRef, type Bill } from "../bills/bill.ts";
import type { Lists, TradeContact } from "../lists.ts";
import { billMoney, receiptRef, settle, type Payment } from "../payments/payment.ts";
import { balanceLine } from "./messages.ts";

const ALWAYS = ["name", "balance", "business"];
const BILL = ["bill", "date", "items", "total", "paid", "pending", "pay by"];
const PAYMENT = ["amount", "paid on", "paid by", "receipt"];
/** Which of a bill or a payment an event has, and whose it is. */
const ABOUT: Record<string, { blanks: string[]; kind?: TradeContact["kind"] }> = {
  sale: { blanks: BILL, kind: "customer" },
  purchase: { blanks: BILL, kind: "supplier" },
  received: { blanks: PAYMENT, kind: "customer" },
  paid: { blanks: PAYMENT, kind: "supplier" },
  pending: { blanks: BILL, kind: "customer" },
  manual: { blanks: [] },
};

/** What Trader can send, to whom and when. */
export const RULES: Rules = {
  events: {
    sale: "When a sale is added",
    received: "When a customer pays",
    pending: "While a sale is pending",
    purchase: "When a purchase is added",
    paid: "When a supplier is paid",
    manual: "Only when someone sends it",
  },
  recipients: { customer: "Customer", supplier: "Supplier", other: "Another number" },
  blanks: (event) => [...ALWAYS, ...(ABOUT[event]?.blanks ?? [])],
  refuse: (event, recipient) => {
    const kind = ABOUT[event]?.kind;
    return kind && recipient !== OTHER && recipient !== kind ? `This message is about a ${kind}. Send it to the ${kind} or another number.` : "";
  },
  after: "the pay by date",
  left: "the bill",
};

const day = (date: string) => (date ? formatDate(date, { day: "numeric", month: "short", year: "numeric" }) : "");
/** Who a message is about, and the bill or payment. */
export type Subject = { contact: TradeContact; bill?: Bill; payment?: Payment };

/** The message a template makes, or nothing when it is for the other side or is about something else. */
export function letters(template: Omit<Template, "active">, { contact, bill, payment }: Subject, lists: Lists, now: string): Letter[] {
  const { event, recipient } = template;
  const { kind = contact.kind, blanks } = ABOUT[event];
  if (kind !== contact.kind || (recipient !== OTHER && recipient !== contact.kind)) return [];
  if ((blanks === BILL && !bill) || (blanks === PAYMENT && !payment)) return [];
  const money = bill && billMoney([bill, ...lists.bills.filter(({ id, contactId }) => contactId === contact.id && id !== bill.id)], [contact], lists.payments, now)[0];
  const values: Record<string, string> = {
    name: contact.contact || contact.name,
    balance: balanceLine(contact, lists),
    business: lists.business.name || "Joy Guru Trader",
    ...(bill && money && {
      bill: bill.number || billRef(bill),
      date: day(bill.date),
      items: bill.items.map(({ bags, name, rate }) => `${bags} bags ${name} at ₹${Number.isInteger(rate) ? rate : rate.toFixed(2)}`).join("\n"),
      total: rupees(money.total),
      paid: rupees(money.paid),
      pending: rupees(money.pending),
      "pay by": day(bill.due),
    }),
    ...(payment && { amount: rupees(payment.amount), "paid on": day(payment.date), "paid by": payment.mode, receipt: receiptRef(payment.id) }),
  };
  const other = recipient === OTHER;
  return [{ templateId: template.id, title: template.name, name: other ? "Another number" : contact.name, phone: other ? template.phone : contact.phone, text: fill(template.message, values), about: aboutOf({ contact, bill, payment }), contactId: contact.id, billId: bill?.id ?? null }];
}
export const aboutOf = ({ contact, bill, payment }: Subject) => (bill ? billRef(bill) : payment ? receiptRef(payment.id) : contact.name);

/** The messages that are on for what a change did. Changing, cancelling or reversing sends nothing. */
export function outgoing(before: Lists, after: Lists, now: string): Outgoing[] {
  const fresh = <Row extends { id: number; date: string }>(old: Row[], rows: Row[]) => rows.filter(({ id, date }) => isRecent(date, now) && !old.some((one) => one.id === id));
  const bills = fresh(before.bills, after.bills);
  // Money paid on the spot is already in the bill's own message
  const payments = fresh(before.payments, after.payments).filter((payment) => !payment.reverses && !bills.some(({ contactId }) => contactId === payment.contactId));
  const send = (event: (contact: TradeContact) => string, contactId: number, about: object) => {
    const contact = after.contacts.find(({ id }) => id === contactId);
    return contact ? after.templates.filter((one) => one.active && one.event === event(contact)).flatMap((one) => letters(one, { contact, ...about }, after, now)).map((letter) => ({ ...letter, again: true })) : [];
  };
  return [...bills.flatMap((bill) => send(() => bill.kind, bill.contactId, { bill })), ...payments.flatMap((payment) => send(({ kind }) => (kind === "customer" ? "received" : "paid"), payment.contactId, { payment }))];
}

/** Reminders due now, counted from the day to pay by, or from the bill's date when none was agreed. */
export function reminders(lists: Lists, now: string, time: string): Letter[] {
  const open = lists.contacts.filter(({ kind }) => kind === "customer").flatMap((contact) => settle(contact, lists.bills, lists.payments).bills.filter(({ pending }) => pending > 0).map(({ bill }) => ({ contact, bill })));
  return lists.templates.filter((one) => one.active && one.event === REMINDER).flatMap((one) => open.filter(({ bill }) => isDue(bill.due || bill.date, one, now, time)).flatMap((about) => letters(one, about, lists, now)));
}
