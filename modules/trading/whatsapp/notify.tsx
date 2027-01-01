"use client";

import { today } from "../../transport/ledger/ledger";
import { SendButton } from "../../whatsapp/send-button";
import { billRef, type Bill } from "../bills/bill";
import type { TradeContact } from "../lists";
import { billsPaidBy, type Payment } from "../payments/payment";
import { API, useTrading } from "../store";
import { letters } from "./message";

type Props = { contact: TradeContact; bill?: Bill; payment?: Payment; /** The portal's own suggestion, offered first. */ message: () => string; notify: (text: string) => void; row?: boolean };

/** Sends a message about a bill, a payment or a whole account by hand. */
export function NotifyButton({ contact, bill, payment, message, notify, row }: Props) {
  const lists = useTrading();
  /** The same invoices the backend attaches, see invoiceFor. */
  function attached() {
    const sales = contact.kind !== "customer" ? [] : bill ? [bill] : payment ? billsPaidBy(payment, contact, lists.bills, lists.payments) : [];
    return sales.length ? `${sales.length === 1 ? "Invoice" : "Invoices"} ${sales.map(billRef).join(", ")} (PDF)` : undefined;
  }
  return (
    <SendButton
      row={row}
      api={API}
      label={`Notify ${contact.name} on WhatsApp`}
      choices={() => [{ templateId: 0, title: "Standard message", name: contact.name, phone: contact.phone, text: message() }, ...lists.templates.flatMap((template) => letters(template, { contact, bill, payment }, lists, today()))].map((one) => ({ ...one, attached: one.phone === contact.phone ? attached() : undefined }))}
      send={(values) => lists.send("POST", "/messages", { ...values, contactId: String(contact.id), billId: String(bill?.id ?? 0), paymentId: String(payment?.id ?? 0) })}
      notify={notify}
    />
  );
}
