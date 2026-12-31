"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { buttonClass, secondaryClass } from "@/components/ui/button";
import { ActiveBadge, DataTable, statusColumn, statusFilter } from "@/components/ui/data-table";
import { ConfirmDialog, Facts, FormDialog, FormSection, SelectField, StatusField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { formatPhone } from "../../transport/contact";
import { shortDate, TwoLines } from "../../transport/ledger/ledger-page";
import type { TradeContact } from "../lists";
import { Missing } from "../missing";
import { settle, statement } from "../payments/payment";
import { PaymentButtons, PaymentForm, PaymentName } from "../payments/payment-form";
import { useTrading } from "../store";
import { balanceMessage } from "../whatsapp/messages";
import { NotifyButton } from "../whatsapp/notify";
import { CUSTOMER_TYPES, whyKeepContact } from "./contact";

type Side = TradeContact["kind"];
const WORDS = {
  customer: { title: "Customers", noun: ["customer", "customers"] as [string, string], icon: "people" as const, href: "/trading/customers", bills: "/trading/sales", due: "To receive", billed: "Sales", paid: "Received" },
  supplier: { title: "Suppliers", noun: ["supplier", "suppliers"] as [string, string], icon: "building" as const, href: "/trading/suppliers", bills: "/trading/purchases", due: "To pay", billed: "Purchases", paid: "Paid" },
};

function ContactForm({ side, contact, onSaved, onClose }: { side: Side; contact?: TradeContact; onSaved: (message: string, id: number) => void; onClose: () => void }) {
  const { send } = useTrading();
  const customer = side === "customer";
  return (
    <FormDialog
      title={`${contact ? "Edit" : "Add"} ${side}`}
      submitLabel={contact ? "Save changes" : `Add ${side}`}
      onSubmit={async (values) => {
        const { id, errors } = await (contact ? send("PUT", `/contacts/${contact.id}`, values) : send("POST", "/contacts", { ...values, kind: side }));
        if (id) onSaved(`${values.name.trim()} ${contact ? "updated" : "added"}`, id);
        return errors;
      }}
      onClose={onClose}
    >
      {(field) => (
        <>
          <FormSection>Contact</FormSection>
          <Field {...field("name")} label={customer ? "Customer name" : "Supplier name"} defaultValue={contact?.name} maxLength={100} autoFocus />
          {customer && <SelectField {...field("type")} label="Type" defaultValue={contact?.type} options={[["", "Choose a type"], ...CUSTOMER_TYPES.map((type): [string, string] => [type, type])]} />}
          <Field {...field("contact")} label="Contact person" defaultValue={contact?.contact} maxLength={60} />
          <Field {...field("phone")} label="WhatsApp number" type="tel" defaultValue={contact?.phone} maxLength={16} />
          <Field {...field("city")} label="City" defaultValue={contact?.city} maxLength={60} />
          <div className={customer ? "" : "sm:col-span-2"}><Field {...field("address")} label="Address" defaultValue={contact?.address} maxLength={200} /></div>
          <FormSection>Tax and account</FormSection>
          <Field {...field("gstin")} label="GSTIN" defaultValue={contact?.gstin} maxLength={18} className="uppercase" />
          {!contact && <Field {...field("opening")} label="Opening balance in ₹" inputMode="numeric" maxLength={14} hint={customer ? "What they already owe you." : "What you already owe them."} />}
          <StatusField active={contact?.active} />
        </>
      )}
    </FormDialog>
  );
}

/** Asks before deleting. When bills need the record, offers to mark it inactive instead. */
function DeleteContact({ contact, onDone, onClose }: { contact: TradeContact; onDone: (message: string, deleted: boolean) => void; onClose: () => void }) {
  const { send, bills, payments } = useTrading();
  const reason = whyKeepContact(contact, { bills, payments });
  const erase = { label: "Delete", danger: true, run: async () => { await send("DELETE", `/contacts/${contact.id}`); onDone(`${contact.name} deleted`, true); } };
  const inactive = { label: "Mark inactive", run: async () => { await send("PUT", "/contacts/active", { ids: [contact.id], active: false }); onDone(`${contact.name} marked inactive`, false); } };
  return (
    <ConfirmDialog
      title={reason ? `Cannot delete this ${contact.kind}` : `Delete this ${contact.kind}?`}
      message={reason || `${contact.name}${contact.opening ? ` and the opening balance of ${rupees(contact.opening)}` : ""} will be removed for good. This cannot be undone.`}
      confirm={!reason ? erase : contact.active ? inactive : undefined}
      onClose={onClose}
    />
  );
}

const Balance = ({ due, advance }: { due: number; advance: number }) => (advance ? <span className="font-semibold text-ok">{rupees(advance)} advance</span> : <span className={`font-semibold ${due ? "text-wait" : "text-ok"}`}>{rupees(due)}</span>);

export function ContactList({ side }: { side: Side }) {
  const { contacts, bills, payments, send } = useTrading();
  const [open, setOpen] = useState<"add" | TradeContact | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const words = WORDS[side];
  const rows = contacts.filter(({ kind }) => kind === side).map((one) => ({ ...one, money: settle(one, bills, payments) }));
  type Row = (typeof rows)[number];
  const mark = (active: boolean) => async (picked: Row[]) => {
    try {
      await send("PUT", "/contacts/active", { ids: picked.map(({ id }) => id), active });
      notify(`${picked.length} marked ${active ? "active" : "inactive"}`);
    } catch (error) {
      notify((error as Error).message);
    }
  };

  return (
    <>
      <DataTable
        noun={words.noun}
        icon={words.icon}
        rows={rows}
        columns={[
          { label: side === "customer" ? "Customer" : "Supplier", cell: ({ id, name, contact }) => <TwoLines top={<Link href={`${words.href}/${id}`} className="text-primary-deep hover:underline">{name}</Link>} below={contact} />, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
          ...(side === "customer" ? [{ label: "Type", cell: ({ type }: Row) => type, value: ({ type }: Row) => type, compare: (a: Row, b: Row) => a.type.localeCompare(b.type) }] : []),
          { label: "Phone", cell: ({ phone }) => formatPhone(phone), value: ({ phone }) => phone },
          { label: "City", cell: ({ city }) => city, value: ({ city }) => city },
          { label: words.billed, cell: ({ money }) => rupees(money.billed), value: ({ money }) => money.billed, compare: (a, b) => a.money.billed - b.money.billed, right: true },
          { label: words.due, cell: ({ money }) => <Balance {...money} />, value: ({ money }) => money.balance, compare: (a, b) => a.money.balance - b.money.balance, right: true },
          statusColumn,
        ]}
        name={({ name }) => name}
        emptyHint={side === "customer" ? "Add the direct customers, sub dealers and retailers you sell to." : "Add the companies you buy cement from."}
        search={{ hint: "Search name, phone or city", text: ({ name, contact, phone, city, gstin }) => [name, contact, phone, city, gstin].join(" ") }}
        filter={{
          label: words.title === "Customers" ? "All customers" : "All suppliers",
          options: [["due", words.due], ["advance", "In advance"], ...(side === "customer" ? CUSTOMER_TYPES.map((type): [string, string] => [type, type]) : []), ...statusFilter.options],
          match: (row, choice) => (choice === "due" ? row.money.due > 0 : choice === "advance" ? row.money.advance > 0 : CUSTOMER_TYPES.includes(choice) ? row.type === choice : statusFilter.match(row, choice)),
        }}
        exportName={words.noun[1]}
        bulk={[{ label: "Mark active", run: mark(true) }, { label: "Mark inactive", run: mark(false) }]}
        added={added}
        onAdd={() => setOpen("add")}
        view={words.href}
        onDelete={setOpen}
      />
      {open === "add" && <ContactForm side={side} onSaved={(message, id) => { setAdded(id); notify(message); }} onClose={() => setOpen(null)} />}
      {open && open !== "add" && <DeleteContact contact={open} onDone={notify} onClose={() => setOpen(null)} />}
      {toast}
    </>
  );
}

/** One customer or supplier: details, balance, and the ledger with every bill and payment. */
export function ContactPage({ side, id }: { side: Side; id: number }) {
  const lists = useTrading();
  const { contacts, bills, payments } = lists;
  const router = useRouter();
  const [open, setOpen] = useState<"edit" | "delete" | "pay" | null>(null);
  const [toast, notify] = useToast();
  const words = WORDS[side];
  const contact = contacts.find((one) => one.id === id && one.kind === side);
  if (!contact) return <Missing what={side} href={words.href} all={words.title} icon={words.icon} />;
  const money = settle(contact, bills, payments);
  const blank = (amount: number) => (amount ? rupees(amount) : "");
  const close = () => setOpen(null);

  return (
    <>
      <Breadcrumb parent={words.title} href={words.href} current={contact.name} />
      <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section className="min-w-0 rounded-media bg-canvas shadow-card">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-5 py-4">
            <h2 className="min-w-0 text-section break-words">{contact.name}</h2>
            <ActiveBadge active={contact.active} />
            <div className="ml-auto flex flex-wrap gap-2.5">
              <button type="button" onClick={() => setOpen("delete")} className={`${secondaryClass} text-danger!`}><Icon name="delete" className="size-4" />Delete</button>
              <NotifyButton contact={contact} message={() => balanceMessage(contact, lists)} notify={notify} />
              <button type="button" onClick={() => setOpen("edit")} className={buttonClass}><Icon name="edit" className="size-4" />Edit</button>
            </div>
          </div>
          <div className="p-5">
            <Facts
              className="grid-cols-2 md:grid-cols-3"
              facts={[...(side === "customer" ? ([["Type", contact.type]] as [string, string][]) : []), ["Contact person", contact.contact], ["WhatsApp number", formatPhone(contact.phone)], ["City", contact.city], ["GSTIN", contact.gstin], ["Address", contact.address]]}
            />
          </div>
        </section>
        <section className="rounded-media bg-canvas p-5 shadow-card">
          <h2 className="text-body font-semibold text-ink-meta">{money.advance ? "In advance" : words.due}</h2>
          <p className="mt-1 text-kpi tracking-tight text-ink tabular-nums">{rupees(money.advance || money.due)}</p>
          <dl className="mt-3 space-y-2 border-t border-line pt-3 text-cell">
            {([["Opening balance", money.opening], [`${words.billed} on ${money.bills.length} ${money.bills.length === 1 ? "bill" : "bills"}`, money.billed], [words.paid, money.paid]] as const).map(([label, amount]) => (
              <div key={label} className="flex justify-between gap-3"><dt className="text-ink-meta">{label}</dt><dd className="font-medium text-ink tabular-nums">{rupees(amount)}</dd></div>
            ))}
          </dl>
        </section>
      </div>
      <DataTable
        title="Ledger"
        noun={["entry", "entries"]}
        icon="ledger"
        rows={statement(contact, bills, payments)}
        columns={[
          { label: "Entry", cell: ({ title, bill, payment }) => (payment ? <PaymentName payment={payment} /> : bill ? <Link href={`${words.bills}/${bill.id}`} className="text-primary-deep hover:underline">{title}</Link> : title), value: ({ title }) => title },
          { label: "Date", cell: ({ date }) => (date ? shortDate(date) : ""), value: ({ date }) => date },
          { label: "Details", cell: ({ detail }) => <span title={detail}>{detail}</span>, value: ({ detail }) => detail },
          { label: words.billed, cell: (row) => blank(row.billed), value: (row) => row.billed, right: true },
          { label: words.paid, cell: (row) => blank(row.paid), value: (row) => row.paid, right: true },
          { label: "Balance", cell: ({ balance }) => <span className="font-semibold text-ink">{rupees(balance)}</span>, value: ({ balance }) => balance, right: true },
        ]}
        name={({ title }) => title}
        emptyHint=""
        exportName={`ledger-${contact.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
        onAdd={() => setOpen("pay")}
        addLabel="Record payment"
        action={({ payment }) => payment && <PaymentButtons payment={payment} onSaved={notify} />}
      />
      {open === "edit" && <ContactForm side={side} contact={contact} onSaved={notify} onClose={close} />}
      {open === "pay" && <PaymentForm contact={contact} onSaved={notify} onClose={close} />}
      {open === "delete" && <DeleteContact contact={contact} onDone={(message, deleted) => (deleted ? router.push(words.href) : notify(message))} onClose={close} />}
      {toast}
    </>
  );
}
