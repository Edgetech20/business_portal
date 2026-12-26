import { readContact, type Errors } from "../../transport/contact.ts";
import type { Lists, TradeContact } from "../lists.ts";

export const CUSTOMER_TYPES = ["Direct customer", "Sub dealer", "Retailer"];
type Form = Record<string, string>;

export const readRupees = (value = "") => Number(value.replace(/[,\s]/g, ""));

/** `current` is the one being edited. Its kind and opening balance stay as they were. */
export function readTradeContact(form: Form, contacts: TradeContact[], current?: TradeContact) {
  const kind = current?.kind ?? (form.kind === "supplier" ? "supplier" : "customer");
  const { contact, errors } = readContact(form, contacts.filter((one) => one.kind === kind && one.id !== current?.id), kind);
  const type = kind === "customer" ? (form.type ?? "") : "";
  if (kind === "customer" && !CUSTOMER_TYPES.includes(type)) errors.type = "Choose the type of customer.";
  const opening = current?.opening ?? readRupees(form.opening);
  if (!Number.isInteger(opening) || opening < 0) errors.opening = "Enter a whole amount in rupees.";
  return { contact: { ...contact, kind, type, opening }, errors: errors as Errors };
}

/** Why a customer or supplier cannot be deleted, or nothing if it can. */
export function whyKeepContact({ id, name, opening }: TradeContact, { bills, payments }: Pick<Lists, "bills" | "payments">) {
  if (bills.some(({ contactId }) => contactId === id) || payments.some(({ contactId }) => contactId === id)) return `${name} has bills or payments, so it cannot be deleted. You can mark it inactive instead.`;
  return opening ? `${name} has an opening balance, so it cannot be deleted. You can mark it inactive instead.` : "";
}
