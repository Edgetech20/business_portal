"use client";

import Link from "next/link";
import { useState } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button, secondaryClass } from "@/components/ui/button";
import { Badge, DataTable, type Column } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { today } from "../../transport/ledger/ledger";
import { shortDate, TwoLines } from "../../transport/ledger/ledger-page";
import { CUSTOMER_TYPES } from "../contacts/contact";
import type { Kind } from "../lists";
import { Missing } from "../missing";
import { billMoney, type BillMoney, type State } from "../payments/payment";
import { PaymentForm } from "../payments/payment-form";
import { useTrading } from "../store";
import { billMessage } from "../whatsapp/messages";
import { NotifyButton } from "../whatsapp/notify";
import { bagsOf, billRef } from "./bill";
import { BillForm } from "./bill-form";
import { Invoice } from "./invoice";

const STATES: Record<State, "ok" | "info" | "wait" | "danger" | "neutral"> = { Paid: "ok", "Part paid": "info", Pending: "wait", Overdue: "danger", Cancelled: "neutral" };
export const BillBadge = ({ state }: { state: State }) => <Badge tone={STATES[state]}>{state}</Badge>;
const WORDS = {
  sale: { title: "Sales", href: "/trading/sales", noun: ["sale", "sales"] as [string, string], icon: "invoice" as const, who: "Customer", people: "/trading/customers", paid: "Received" },
  purchase: { title: "Purchases", href: "/trading/purchases", noun: ["purchase", "purchases"] as [string, string], icon: "bag" as const, who: "Supplier", people: "/trading/suppliers", paid: "Paid" },
};

/** Cancels a wrong bill. It stays on record with its number, so the series has no gaps. */
function CancelBill({ bill, onDone, onClose }: { bill: BillMoney; onDone: (message: string) => void; onClose: () => void }) {
  const { send } = useTrading();
  return (
    <ConfirmDialog
      title={`Cancel ${billRef(bill)}?`}
      message={`This ${bill.kind} of ${rupees(bill.total)} stays on record marked as cancelled, and no longer counts in any balance.${bill.paid ? ` The ${rupees(bill.paid)} paid on it moves to other bills, or becomes an advance.` : ""} This cannot be undone.`}
      confirm={{
        label: `Cancel ${bill.kind}`,
        danger: true,
        run: async () => {
          await send("POST", `/bills/${bill.id}/cancel`);
          onDone(`${billRef(bill)} cancelled`);
        },
      }}
      onClose={onClose}
    />
  );
}

export function BillList({ kind }: { kind: Kind }) {
  const { bills, contacts, payments } = useTrading();
  const [open, setOpen] = useState<"add" | BillMoney | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const words = WORDS[kind];
  const contactOf = ({ contactId }: BillMoney) => contacts.find(({ id }) => id === contactId)!;
  const goods = ({ items }: BillMoney) => items.map(({ bags, name }) => `${bags} ${name}`).join(", ");
  const amount = (label: string, key: "total" | "paid" | "pending"): Column<BillMoney> => ({ label, cell: (row) => <span className={key === "pending" && row.pending ? "font-semibold text-wait" : ""}>{rupees(row[key])}</span>, value: (row) => row[key], compare: (a, b) => a[key] - b[key], right: true });

  return (
    <>
      <DataTable
        noun={words.noun}
        icon={words.icon}
        rows={billMoney(bills, contacts, payments, today()).filter((bill) => bill.kind === kind)}
        columns={[
          { label: kind === "sale" ? "Invoice" : "Purchase", cell: (row) => <TwoLines top={<Link href={`${words.href}/${row.id}`} className="text-primary-deep hover:underline">{billRef(row)}</Link>} below={shortDate(row.date)} />, value: billRef, compare: (a, b) => b.date.localeCompare(a.date) || b.id - a.id },
          { label: words.who, cell: (row) => <TwoLines top={contactOf(row).name} below={kind === "sale" ? contactOf(row).type : row.number ? `Bill ${row.number}` : contactOf(row).city} />, value: (row) => contactOf(row).name, compare: (a, b) => contactOf(a).name.localeCompare(contactOf(b).name) },
          { label: "Bags", cell: (row) => <span title={goods(row)}>{bagsOf(row)}</span>, value: bagsOf, compare: (a, b) => bagsOf(a) - bagsOf(b), right: true },
          { label: "GST", cell: ({ gst }) => (gst ? "Yes" : "No"), value: ({ gst }) => (gst ? "Yes" : "No") },
          amount("Total", "total"),
          amount(words.paid, "paid"),
          amount("Pending", "pending"),
          { label: "Status", cell: ({ state }) => <BillBadge state={state} />, value: ({ state }) => state },
        ]}
        name={billRef}
        emptyHint={kind === "sale" ? "Add the first invoice to a customer." : "Add the first bill from a supplier."}
        search={{ hint: `Search bill, ${words.who.toLowerCase()} or product`, text: (row) => [billRef(row), row.number, contactOf(row).name, contactOf(row).phone, row.vehicle, goods(row)].join(" ") }}
        filter={{
          label: `All ${words.noun[1]}`,
          options: [["open", "Anything pending"], ...Object.keys(STATES).map((state): [string, string] => [state, state]), ["gst", "With GST"], ["plain", "Without GST"], ...(kind === "sale" ? CUSTOMER_TYPES.map((type): [string, string] => [type, type]) : [])],
          match: (row, choice) => (choice === "open" ? row.pending > 0 : choice === "gst" ? row.gst : choice === "plain" ? !row.gst : row.state === choice || contactOf(row).type === choice),
        }}
        date={({ date }) => date}
        exportName={words.noun[1]}
        added={added}
        onAdd={() => setOpen("add")}
        addLabel={`New ${kind}`}
        view={words.href}
        action={(row) => !row.cancelled && <button type="button" onClick={() => setOpen(row)} aria-label={`Cancel ${billRef(row)}`} title={`Cancel ${kind}`} className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-danger-soft hover:text-danger"><Icon name="cancel" className="size-4" /></button>}
      />
      {open === "add" && <BillForm kind={kind} onSaved={(message, id) => { setAdded(id); notify(message); }} onClose={() => setOpen(null)} />}
      {open && open !== "add" && <CancelBill bill={open} onDone={notify} onClose={() => setOpen(null)} />}
      {toast}
    </>
  );
}

/** One bill as it prints, with its payment status and what can be done with it. */
export function BillPage({ kind, id }: { kind: Kind; id: number }) {
  const lists = useTrading();
  const { bills, contacts, payments, business } = lists;
  const [open, setOpen] = useState<"edit" | "cancel" | "pay" | null>(null);
  const [toast, notify] = useToast();
  const words = WORDS[kind];
  const bill = billMoney(bills, contacts, payments, today()).find((one) => one.id === id && one.kind === kind);
  if (!bill) return <Missing what={words.noun[0]} href={words.href} all={words.title} icon={words.icon} />;
  const contact = contacts.find((one) => one.id === bill.contactId)!;
  const close = () => setOpen(null);

  return (
    <>
      <div className="print:hidden">
        <Breadcrumb parent={words.title} href={words.href} current={billRef(bill)} />
        <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-media bg-canvas px-5 py-4 shadow-card">
          <h2 className="text-section">{billRef(bill)}</h2>
          <BillBadge state={bill.state} />
          <Link href={`${words.people}/${contact.id}`} className="text-body text-primary-deep hover:underline">{contact.name}</Link>
          <div className="ml-auto flex flex-wrap gap-2.5">
            {!bill.cancelled && <button type="button" onClick={() => setOpen("cancel")} className={`${secondaryClass} text-danger!`}><Icon name="cancel" className="size-4" />Cancel {kind}</button>}
            {!bill.cancelled && <button type="button" onClick={() => setOpen("edit")} className={secondaryClass}><Icon name="edit" className="size-4" />Edit</button>}
            <button type="button" onClick={() => window.print()} className={secondaryClass}><Icon name="print" className="size-4" />Print</button>
            {!bill.cancelled && <NotifyButton contact={contact} message={() => billMessage(bill, contact, lists, today())} notify={notify} />}
            {bill.pending > 0 && <Button onClick={() => setOpen("pay")}><Icon name="rupee" className="size-4" />Record payment</Button>}
          </div>
        </div>
        {kind === "sale" && !business.name && <p className="mb-4 rounded-control bg-wait-soft px-4 py-3 text-cell text-wait">Your address, phone and GSTIN are not on this invoice yet. <Link href="/trading/settings" className="font-semibold underline">Add them in Settings</Link></p>}
      </div>
      <div className="mx-auto max-w-4xl rounded-media bg-canvas p-5 shadow-card sm:p-9 print:max-w-none print:p-0 print:shadow-none"><Invoice bill={bill} contact={contact} business={business} money={bill} /></div>
      {open === "edit" && <BillForm kind={kind} bill={bill} onSaved={notify} onClose={close} />}
      {open === "cancel" && <CancelBill bill={bill} onDone={notify} onClose={close} />}
      {open === "pay" && <PaymentForm contact={contact} onSaved={notify} onClose={close} />}
      {toast}
    </>
  );
}
