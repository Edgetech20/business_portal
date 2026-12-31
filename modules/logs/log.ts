import { billRef } from "../trading/bills/bill.ts";
import { receiptRef } from "../trading/payments/payment.ts";
import { paymentRef, tripRef } from "../transport/ledger/ledger.ts";
import { wordsIn, type Design } from "../website/design.ts";

export const KINDS = { login: "Login", change: "Change", whatsapp: "WhatsApp", error: "Error" };
export type Kind = keyof typeof KINDS;
/** One value, before and after. */
export type Detail = [label: string, from: string, to: string];
/** `at` is an ISO time. `who` is the name as it was then, and empty when nobody was logged in. */
export type Log = { id: number; at: string; kind: Kind; area: string; who: string; title: string; record: string; address: string; details: Detail[] };
/** `more` when the days hold more than are sent. */
export type Logs = { logs: Log[]; more: boolean };
export const MAX_LOGS = 2000;

/** What each change is called in the log. A test checks that none is missing. */
export const TITLES: Record<string, Record<string, string>> = {
  transport: {
    "POST /parties": "Party added", "PUT /parties/:id": "Party changed", "PUT /parties/active": "Party status changed", "DELETE /parties/:id": "Party deleted",
    "POST /transporters": "Transporter added", "PUT /transporters/:id": "Transporter changed", "PUT /transporters/active": "Transporter status changed", "DELETE /transporters/:id": "Transporter deleted",
    "POST /transporters/:id/vehicles": "Vehicle added", "PUT /transporters/:id/vehicles/:id": "Vehicle changed", "DELETE /transporters/:id/vehicles/:id": "Vehicle deleted",
    "POST /trips": "Booking added", "PUT /trips/:id": "Booking changed", "DELETE /trips/:id": "Booking deleted", "POST /trips/:id/step": "Booking moved on a step", "POST /trips/:id/undo": "Booking step undone",
    "PUT /requests/:id/closed": "Order request closed or opened", "DELETE /requests/:id": "Order request deleted", "PUT /offers/:id/closed": "Lorry offer closed or opened", "DELETE /offers/:id": "Lorry offer deleted",
    "PUT /trips/:id/dispute": "Dispute recorded", "DELETE /trips/:id/dispute": "Dispute cleared",
    "POST /trips/:id/documents": "Document added", "DELETE /documents/:id": "Document deleted",
    "POST /payments": "Payment recorded", "POST /payments/:id/reverse": "Payment reversed",
    "POST /expenses": "Expense added", "PUT /expenses/:id": "Expense changed", "DELETE /expenses/:id": "Expense deleted",
    "POST /rates": "Brokerage rate added", "PUT /rates/:id": "Brokerage rate changed", "DELETE /rates/:id": "Brokerage rate deleted",
    "POST /templates": "WhatsApp message added", "PUT /templates/:id": "WhatsApp message changed", "PUT /templates/active": "WhatsApp message turned on or off", "DELETE /templates/:id": "WhatsApp message deleted",
    "POST /trips/:id/messages": "WhatsApp message written", "POST /messages/:id/retry": "WhatsApp message to send again",
  },
  trading: {
    "POST /contacts": "Customer or supplier added", "PUT /contacts/:id": "Customer or supplier changed", "PUT /contacts/active": "Customer or supplier status changed", "DELETE /contacts/:id": "Customer or supplier deleted",
    "POST /products": "Product added", "PUT /products/:id": "Product changed", "PUT /products/active": "Product status changed", "DELETE /products/:id": "Product deleted",
    "POST /sales": "Sale added", "POST /purchases": "Purchase added", "PUT /bills/:id": "Bill changed", "POST /bills/:id/cancel": "Bill cancelled", "DELETE /bills/:id": "Bill deleted",
    "POST /payments": "Payment recorded", "POST /payments/:id/reverse": "Payment reversed", "DELETE /payments/:id": "Payment deleted", "PUT /business": "Settings changed",
    "POST /templates": "WhatsApp message added", "PUT /templates/:id": "WhatsApp message changed", "PUT /templates/active": "WhatsApp message turned on or off", "DELETE /templates/:id": "WhatsApp message deleted",
    "POST /messages": "WhatsApp message written", "POST /messages/:id/retry": "WhatsApp message to send again",
  },
  account: {
    "PUT /profile": "Own profile changed", "PUT /profile/password": "Own password changed",
    "POST /users": "User added", "PUT /users/:id": "User changed", "DELETE /users/:id": "User deleted",
  },
  website: {
    "PUT /texts": "Website texts changed",
    "POST /questions": "Website question added", "PUT /questions/:id": "Website question changed", "POST /questions/:id/move": "Website question moved", "DELETE /questions/:id": "Website question deleted",
    "POST /contacts": "Website contact detail added", "PUT /contacts/:id": "Website contact detail changed", "POST /contacts/:id/move": "Website contact detail moved", "DELETE /contacts/:id": "Website contact detail deleted",
    "POST /pictures": "Website picture added",
    "POST /sections": "Website section added", "PUT /sections/:id": "Website section changed", "PUT /sections/:id/active": "Website section turned on or off", "POST /sections/:id/move": "Website section moved", "DELETE /sections/:id": "Website section deleted",
  },
};

type Row = Record<string, unknown> & { id: number };
type Lists = Record<string, unknown>;
const text = (value: unknown) => String(value ?? "");

const SINGLE: Record<string, string> = { business: "Business details", texts: "Website" };

/** What people call a record. */
function nameOf(area: string, list: string, row: Row) {
  if (list === "trips") return tripRef(row.id);
  if (list === "bills") return billRef(row as unknown as Parameters<typeof billRef>[0]);
  if (list === "payments") return area === "trading" ? receiptRef(row.id) : paymentRef(row.id);
  if (list === "rates") return `${row.tyres} tyres, ${row.tonnes} tonnes`;
  return text(row.name || row.category || row.title || row.question || row.label || row.value || row.type);
}

/** The record at this address, for a save that changed nothing in it. */
export function savedAt(area: string, path: string, id: number, lists: Lists) {
  const list = path.split("/")[1];
  const row = Array.isArray(lists[list]) && (lists[list] as Row[]).find((one) => one.id === id);
  return row ? nameOf(area, list, row) : "";
}

const LABELS: Record<string, string> = { gstin: "GSTIN", gst: "GST", igst: "IGST", hsn: "HSN", pan: "PAN", ifsc: "IFSC", upi: "UPI ID", contact: "Contact person", contactId: "Customer or supplier", partyId: "Party", transporterId: "Transporter", event: "When", recipient: "Send to", trip: "Booking", gstOn: "GST on bills", showGstin: "GSTIN on all invoices", loadAt: "Pickup address", unloadAt: "Drop address", due: "Pay by", purchaseId: "From purchase" };
const labelOf = (key: string) => LABELS[key] ?? key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`).replace(/^./, (letter) => letter.toUpperCase());
const LINKS: Record<string, string> = { contactId: "contacts", partyId: "parties", transporterId: "transporters" };
const MAX_VALUE = 400;

/** A saved value in words. Links to other records are shown by name. */
function show(key: string, value: unknown, lists: Lists): string {
  if (value === undefined || value === null || value === "" || (value === 0 && /Id$|^trip$/.test(key))) return "";
  if (key === "design") return wordsIn(value as Design).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (key === "trip") return tripRef(Number(value));
  if (key === "purchaseId") return billRef({ kind: "purchase", id: Number(value), number: "" });
  if (LINKS[key]) return text((lists[LINKS[key]] as Row[] | undefined)?.find(({ id }) => id === value)?.name ?? value);
  if (Array.isArray(value)) return value.map((one) => Object.entries(one).filter(([part]) => part !== "id" && part !== "productId").map(([part, inner]) => [labelOf(part), show(part, inner, lists)]).filter(([, inner]) => inner).map((pair) => pair.join(" ")).join(", ")).join("; ");
  return text(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
const short = (value: string) => (value.length > MAX_VALUE ? `${value.slice(0, MAX_VALUE)}…` : value);

/** Finds what a change did, by comparing everything before it with everything after. */
export function compare(area: string, before: Lists, after: Lists): { record: string; details: Detail[] } {
  const found: { name: string; details: Detail[] }[] = [];
  for (const list of Object.keys(after)) {
    if (list === "me") continue; // the same person is in users
    const rows = (lists: Lists) => new Map((Array.isArray(lists[list]) ? (lists[list] as Row[]) : [{ ...(lists[list] as object), id: 0 } as Row]).map((row) => [row.id, row]));
    const [old, now] = [rows(before), rows(after)];
    for (const id of new Set([...old.keys(), ...now.keys()])) {
      const [was, is] = [old.get(id), now.get(id)];
      if (JSON.stringify(was) === JSON.stringify(is)) continue;
      const keys = [...new Set([...Object.keys(is ?? {}), ...Object.keys(was ?? {})])].filter((key) => key !== "id" && JSON.stringify(was?.[key]) !== JSON.stringify(is?.[key]));
      const details = keys.map((key): Detail => [labelOf(key), short(show(key, was?.[key], before)), short(show(key, is?.[key], after))]).filter(([, from, to]) => from !== to);
      found.push({ name: SINGLE[list] ?? nameOf(area, list, (is ?? was)!), details });
    }
  }
  const names = [...new Set(found.map(({ name }) => name))];
  return {
    record: names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : ""),
    details: found.flatMap(({ name, details }) => details.map(([label, from, to]): Detail => [found.length > 1 ? `${name}: ${label}` : label, from, to])).slice(0, 100),
  };
}
