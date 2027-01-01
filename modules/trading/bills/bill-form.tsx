"use client";

import { useState } from "react";
import { secondaryClass } from "@/components/ui/button";
import { FormDialog, SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { rupees } from "@/lib/format";
import { ending } from "../../transport/bookings/booking";
import { Group } from "../../transport/bookings/booking-form";
import { MODES, today } from "../../transport/ledger/ledger";
import { shortDate } from "../../transport/ledger/ledger-page";
import { formatPhone } from "../../transport/contact";
import { CUSTOMER_TYPES } from "../contacts/contact";
import type { Kind } from "../lists";
import { settle } from "../payments/payment";
import { useTrading } from "../store";
import { two, billRef, cycleOf, MAX_ITEMS, readBill, type Bill } from "./bill";
import { Invoice } from "./invoice";
import { lotsOf } from "./lots";

type Line = { key: number; productId: string; bags: string; rate: string; purchaseId: string };
const LINE_FIELDS = ["productId", "bags", "rate", "purchaseId"] as const;
const EMPTY: Line = { key: 0, productId: "", bags: "", rate: "", purchaseId: "" };

/** Adds a sale or purchase, or edits one, with the bill drawn beside the form as it is typed. `from` is the purchase being sold: a new sale starts with the bags left on it. */
export function BillForm({ kind, bill, from, onSaved, onClose }: { kind: Kind; bill?: Bill; from?: Bill; onSaved: (message: string, id: number) => void; onClose: () => void }) {
  const lists = useTrading();
  const { contacts, products, bills, payments, business, send } = lists;
  const sale = kind === "sale";
  const who = sale ? "customer" : "supplier";
  const [typed, setTyped] = useState<Record<string, string>>({
    contactId: String(bill?.contactId ?? ""),
    date: bill?.date ?? today(),
    due: bill?.due ?? "",
    gst: bill?.gst ? "yes" : "no",
    number: sale ? "" : (bill?.number ?? ""),
    vehicle: bill?.vehicle ?? "",
    freight: bill?.freight ? String(bill.freight) : "",
    note: bill?.note ?? "",
    // Sales only: the customer as typed, and what is asked for when they are new
    name: contacts.find(({ id }) => id === bill?.contactId)?.name ?? "",
    type: "",
    phone: "",
    city: "",
    gstin: "",
  });
  const [items, setItems] = useState<Line[]>(() => bill?.items.map(({ productId, bags, rate, purchaseId }, key) => ({ key, productId: String(productId), bags: String(bags), rate: String(rate), purchaseId: String(purchaseId ?? "") })) ?? (from ? lotsOf(from, bills).filter(({ left }) => left > 0).map(({ productId, left }, key) => ({ key, productId: String(productId), bags: String(left), rate: "", purchaseId: String(from.id) })) : [EMPTY]));
  const set = (name: string, value: string) => setTyped((now) => ({ ...now, [name]: value }));

  const name = typed.name.trim().replace(/\s+/g, " ").toLowerCase();
  const named = sale && name ? contacts.find((one) => one.kind === who && one.name.toLowerCase() === name) : undefined;
  const usable = named && (named.active || named.id === bill?.contactId);
  const contactId = sale ? (usable ? String(named.id) : "") : typed.contactId;
  const isNew = sale && Boolean(name) && !named;
  const known = contacts.find(({ id }) => id === Number(contactId));
  const money = known && settle(known, bills, payments);
  // Read the same way as the server will, so the preview shows what will be saved. Lines still being typed are left out
  const all = { ...typed, contactId, ...Object.fromEntries(items.flatMap((line, i) => LINE_FIELDS.map((name) => [name + ending(i), line[name]]))) };
  const { bill: draft, customer } = readBill(all, kind, lists, today(), bill);
  const contact = known ?? (customer && { ...customer, id: 0 });
  const preview = { ...draft, freight: draft.freight || 0, cancelled: false, items: draft.items.filter(({ bags, rate }) => bags > 0 && rate > 0) };

  // Oldest first. What this bill took before counts as left
  const others = bills.filter(({ id }) => id !== bill?.id);
  const lots = sale ? others.filter(({ kind: side, cancelled, date }) => side === "purchase" && !cancelled && date <= (typed.date || today())).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).flatMap((one) => lotsOf(one, others)) : [];
  const lotOptions = ({ productId, purchaseId }: Line) =>
    lots.filter((lot) => lot.productId === Number(productId) && (lot.left > 0 || lot.purchase.id === Number(purchaseId))).map(({ purchase, rate, left }): [string, string] => [String(purchase.id), `${billRef(purchase)}, ${contacts.find(({ id }) => id === purchase.contactId)?.name}, ${shortDate(purchase.date)}, bought at ₹${two.format(rate)}, ${left} bags left`]);

  const chosen = new Set((bill ?? from)?.items.map(({ productId }) => productId));
  const productOptions = products.filter(({ id, active }) => active || chosen.has(id)).map(({ id, name }): [string, string] => [String(id), name]);
  const contactOptions = contacts.filter(({ kind: side, active, id }) => side === who && (active || id === bill?.contactId)).map(({ id, name, type }): [string, string] => [String(id), type ? `${name} (${type})` : name]);

  return (
    <FormDialog
      title={bill ? `Edit ${sale ? "sale" : "purchase"}, ${billRef(bill)}` : from ? `Sell ${billRef(from)}, cycle ${cycleOf(from)}` : sale ? "New sale" : "New purchase"}
      submitLabel={bill ? "Save changes" : sale ? "Save invoice" : "Save purchase"}
      onSubmit={async (values) => {
        const { id, errors } = await (bill ? send("PUT", `/bills/${bill.id}`, values) : send("POST", sale ? "/sales" : "/purchases", values));
        if (id) onSaved(bill ? `${billRef(bill)} updated` : sale ? "Invoice saved" : `${billRef({ kind, id, number: "" })} saved`, id);
        // A missing customer is shown on the name, as there is no list to choose from
        return sale && errors.contactId ? { ...errors, name: errors.contactId } : errors;
      }}
      onClose={onClose}
      aside={
        <div className="h-full overflow-y-auto bg-band p-4 sm:p-6">
          <div className="mx-auto max-w-2xl rounded-media bg-canvas p-5 shadow-card sm:p-7"><Invoice bill={preview} contact={contact} business={business} /></div>
        </div>
      }
    >
      {(field) => {
        const live = (name: string) => {
          const props = field(name);
          return { ...props, value: typed[name], onChange: (event: React.ChangeEvent<HTMLInputElement>) => { props.onChange(); set(name, event.target.value); } };
        };
        const pick = (name: string) => {
          const props = field(name);
          return { ...props, defaultValue: typed[name], onChange: (value: string) => { props.onChange(); set(name, value); } };
        };
        const change = (key: number, name: (typeof LINE_FIELDS)[number], value: string) => setItems((now) => now.map((one) => (one.key === key ? { ...one, [name]: value } : one)));
        function remove(key: number) {
          // The lines after it move up a number, so messages would sit on the wrong one
          items.forEach((_, i) => LINE_FIELDS.forEach((name) => field(name + ending(i)).onChange()));
          setItems((now) => now.filter((one) => one.key !== key));
        }
        return (
          <>
            <Group icon={sale ? "invoice" : "bag"} title={sale ? "Invoice" : "Purchase"} className="sm:grid-cols-2">
              <div className="min-w-0">
                {sale ? (
                  <>
                    <Field {...live("name")} label="Customer" icon="search" list="customers" maxLength={100} hint={isNew ? "New customer. Saved with this invoice." : named && !usable ? "This customer is inactive. Mark them active under Customers first." : undefined} />
                    <datalist id="customers">
                      {contacts.filter(({ kind: side, active }) => side === who && active).map((one) => <option key={one.id} value={one.name}>{[one.type, one.city, formatPhone(one.phone)].filter(Boolean).join(", ")}</option>)}
                    </datalist>
                    <input type="hidden" name="contactId" value={contactId} />
                  </>
                ) : (
                  <SelectField {...pick("contactId")} label="Supplier" options={[["", contactOptions.length ? "Choose a supplier" : "Add a supplier first"], ...contactOptions]} />
                )}
                {money && (money.due > 0 || money.advance > 0) && <p className="mt-1.5 text-helper text-ink-meta">{money.due ? `${rupees(money.due)} pending now` : `${rupees(money.advance)} in advance`}</p>}
              </div>
              {isNew && (
                <>
                  <SelectField {...pick("type")} label="Customer type" options={[["", "Choose a type"], ...CUSTOMER_TYPES.map((type): [string, string] => [type, type])]} />
                  <Field {...live("phone")} label="WhatsApp number" type="tel" maxLength={16} />
                  <Field {...live("city")} label="City" maxLength={60} />
                  <Field {...live("gstin")} label="GSTIN" maxLength={18} className="uppercase" />
                </>
              )}
              {(business.gstOn || bill?.gst) && <SelectField {...pick("gst")} label="GST" options={[["no", "Without GST"], ["yes", "With GST"]]} />}
              <Field {...live("date")} label={sale ? "Invoice date" : "Bill date"} type="date" max={today()} />
              <Field {...live("due")} label="Payment due by" type="date" min={typed.date} />
              {!sale && <Field {...live("number")} label="Supplier's bill number" maxLength={40} />}
              <Field {...live("vehicle")} label="Vehicle number" maxLength={16} className="uppercase" />
            </Group>
            <Group icon="product" title="Products" className="">
              {items.map((line, i) => {
                const end = ending(i);
                const product = field(`productId${end}`);
                const source = field(`purchaseId${end}`);
                const number = (name: "bags" | "rate") => {
                  const props = field(name + end);
                  return { ...props, value: line[name], onChange: (event: React.ChangeEvent<HTMLInputElement>) => { props.onChange(); change(line.key, name, event.target.value); } };
                };
                return (
                  <div key={line.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-3 gap-y-3 not-first:border-t not-first:border-line not-first:pt-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                    <div className="col-span-3 sm:col-span-1">
                      <SelectField {...product} label="Product" defaultValue={line.productId} options={[["", productOptions.length ? "Choose a product" : "Add a product first"], ...productOptions]} onChange={(value) => { product.onChange(); source.onChange(); change(line.key, "productId", value); change(line.key, "purchaseId", ""); }} />
                    </div>
                    <Field {...number("bags")} label="Bags" inputMode="numeric" maxLength={7} />
                    <Field {...number("rate")} label={typed.gst === "yes" ? "Rate before GST in ₹" : "Rate per bag in ₹"} inputMode="decimal" maxLength={9} />
                    <button type="button" disabled={items.length === 1} onClick={() => remove(line.key)} aria-label={`Remove product ${i + 1}`} title="Remove" className="mt-6.5 flex size-10.5 items-center justify-center rounded-control text-ink-meta hover:bg-danger-soft hover:text-danger disabled:invisible"><Icon name="close" className="size-4" /></button>
                    {sale && line.productId && (
                      <div className="col-span-3 sm:col-span-4">
                        <SelectField key={line.productId} {...source} label="From purchase" defaultValue={line.purchaseId} options={[["", lotOptions(line).length ? "Not chosen" : "No purchase with bags left"], ...lotOptions(line)]} onChange={(value) => { source.onChange(); field(`bags${end}`).onChange(); change(line.key, "purchaseId", value); }} />
                      </div>
                    )}
                  </div>
                );
              })}
              {items.length < MAX_ITEMS && <div><button type="button" onClick={() => setItems((now) => [...now, { ...EMPTY, key: Math.max(...now.map(({ key }) => key)) + 1 }])} className={secondaryClass}><Icon name="plus" className="size-4" />Add another product</button></div>}
            </Group>
            <Group icon="expense" title="Other details" className="sm:grid-cols-2">
              <Field {...live("freight")} label="Freight and loading in ₹" inputMode="numeric" maxLength={10} />
              <Field {...live("note")} label="Note" maxLength={200} />
            </Group>
            {!bill && (
              <Group icon="rupee" title={sale ? "Received now" : "Paid now"} className="sm:grid-cols-3">
                <Field {...field("paid")} label="Amount in ₹" inputMode="numeric" maxLength={14} hint={money?.due ? "Older bills are cleared first." : "Leave empty for full credit."} />
                <SelectField {...field("mode")} label="Paid by" options={MODES.map((mode) => [mode, mode])} />
                <Field {...field("reference")} label="Reference" maxLength={40} />
              </Group>
            )}
          </>
        );
      }}
    </FormDialog>
  );
}
