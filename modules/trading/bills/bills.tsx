"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button, secondaryClass } from "@/components/ui/button";
import { Badge, DataTable, type Column } from "@/components/ui/data-table";
import { ConfirmDialog, Dialog, Facts } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Panel } from "@/components/ui/panel";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { formatPhone } from "../../transport/contact";
import { today } from "../../transport/ledger/ledger";
import { shortDate, TwoLines } from "../../transport/ledger/ledger-page";
import { formatVehicle } from "../../transport/transporters/transporter";
import { CUSTOMER_TYPES } from "../contacts/contact";
import type { Kind } from "../lists";
import { Missing } from "../missing";
import { billMoney, paymentsOn, receiptRef, settle, type BillMoney, type State } from "../payments/payment";
import { PaymentButtons, PaymentForm } from "../payments/payment-form";
import { useTrading } from "../store";
import { billMessage } from "../whatsapp/messages";
import { NotifyButton } from "../whatsapp/notify";
import { summaryOf, two, bagsOf, billRef, cycleOf, metricTons, totals, whyKeepBill, type Bill, type Item } from "./bill";
import { BillForm } from "./bill-form";
import { BAGS, PROFIT, RECEIVED, SOLD_AT, soldTo } from "../ledger/ledger-page";
import { Invoice } from "./invoice";
import { dealsOf, lotsOf, type Deal } from "./lots";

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

/** Removes a bill for good. Payments are kept, as one can be for several bills. */
function DeleteBill({ bill, onDone, onClose }: { bill: BillMoney; onDone: (message: string) => void; onClose: () => void }) {
  const { send, bills } = useTrading();
  const reason = whyKeepBill(bill, bills);
  return (
    <ConfirmDialog
      title={reason ? `Cannot delete ${billRef(bill)} yet` : `Delete ${billRef(bill)}?`}
      message={reason || `This ${bill.kind} of ${rupees(bill.total)} will be removed for good.${bill.paid ? ` The ${rupees(bill.paid)} paid on it moves to other bills, or becomes an advance. If that money was a mistake too, delete the payment as well.` : ""} This cannot be undone.`}
      confirm={reason ? undefined : {
        label: `Delete ${bill.kind}`,
        danger: true,
        run: async () => {
          await send("DELETE", `/bills/${bill.id}`);
          onDone(`${billRef(bill)} deleted`);
        },
      }}
      onClose={onClose}
    />
  );
}

export function BillList({ kind }: { kind: Kind }) {
  const { bills, contacts, payments } = useTrading();
  const [open, setOpen] = useState<"add" | BillMoney | null>(null);
  const [selling, setSelling] = useState<BillMoney | null>(null);
  const [deleting, setDeleting] = useState<BillMoney | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const words = WORDS[kind];
  const contactOf = ({ contactId }: BillMoney) => contacts.find(({ id }) => id === contactId)!;
  /** Bags of a purchase not sold yet. */
  const left = (row: BillMoney) => (row.kind === "purchase" && !row.cancelled ? lotsOf<Bill>(row, bills).reduce((sum, lot) => sum + lot.left, 0) : 0);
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
          { label: "Cycle", cell: (row) => (kind === "sale" || row.cancelled ? cycleOf(row) || "–" : <TwoLines top={cycleOf(row)} below={left(row) ? `${left(row).toLocaleString("en-IN")} bags to sell` : "All sold"} />), value: cycleOf },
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
        search={{ hint: `Search bill, ${words.who.toLowerCase()} or product`, text: (row) => [billRef(row), cycleOf(row), row.number, contactOf(row).name, contactOf(row).phone, row.vehicle, goods(row)].join(" ") }}
        filter={{
          label: `All ${words.noun[1]}`,
          options: [["open", "Anything pending"], ...Object.keys(STATES).map((state): [string, string] => [state, state]), ["gst", "With GST"], ["plain", "Without GST"], ...(kind === "sale" ? [["unlinked", "Purchase not chosen"] as [string, string]] : []), ...(kind === "sale" ? CUSTOMER_TYPES.map((type): [string, string] => [type, type]) : [])],
          match: (row, choice) => (choice === "open" ? row.pending > 0 : choice === "gst" ? row.gst : choice === "plain" ? !row.gst : choice === "unlinked" ? !row.cancelled && row.items.some(({ purchaseId }) => !purchaseId) : row.state === choice || contactOf(row).type === choice),
        }}
        date={({ date }) => date}
        exportName={words.noun[1]}
        added={added}
        onAdd={() => setOpen("add")}
        addLabel={`New ${kind}`}
        view={words.href}
        onDelete={setDeleting}
        action={(row) => !row.cancelled && <>{left(row) > 0 && <button type="button" onClick={() => setSelling(row)} aria-label={`Sell ${billRef(row)}`} title="Sell" className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-band-blue hover:text-primary-deep"><Icon name="invoice" className="size-4" /></button>}<button type="button" onClick={() => setOpen(row)} aria-label={`Cancel ${billRef(row)}`} title={`Cancel ${kind}`} className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-danger-soft hover:text-danger"><Icon name="cancel" className="size-4" /></button></>}
      />
      {open === "add" && <BillForm kind={kind} onSaved={(message, id) => { setAdded(id); notify(message); }} onClose={() => setOpen(null)} />}
      {deleting && <DeleteBill bill={deleting} onDone={notify} onClose={() => setDeleting(null)} />}
      {selling && <BillForm kind="sale" from={selling} onSaved={notify} onClose={() => setSelling(null)} />}
      {open && open !== "add" && <CancelBill bill={open} onDone={notify} onClose={() => setOpen(null)} />}
      {toast}
    </>
  );
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

/** One bill: its details and the payments on it. The invoice itself shows only when editing and in print. */
export function BillPage({ kind, id }: { kind: Kind; id: number }) {
  const lists = useTrading();
  const { bills, contacts, payments, business } = lists;
  const router = useRouter();
  const [open, setOpen] = useState<"edit" | "cancel" | "pay" | "history" | "sell" | "delete" | null>(null);
  const [toast, notify] = useToast();
  const words = WORDS[kind];
  const bill = billMoney(bills, contacts, payments, today()).find((one) => one.id === id && one.kind === kind);
  if (!bill) return <Missing what={words.noun[0]} href={words.href} all={words.title} icon={words.icon} />;
  const contact = contacts.find((one) => one.id === bill.contactId)!;
  const { lines } = totals(bill);
  const all = billMoney(bills, contacts, payments, today());
  const nameOf = ({ contactId }: BillMoney) => contacts.find((one) => one.id === contactId)!.name;
  const deals = dealsOf(all).filter(({ lot, sale }) => (kind === "sale" ? sale?.id === id : lot.purchase.id === id));
  const sold = deals.reduce((sum, { sale, bags }) => sum + (sale ? bags : 0), 0);
  const account = settle(contact, bills, payments);
  const bags = bagsOf(bill);
  const late = bill.due ? daysBetween(bill.due, today()) : 0;
  const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;
  const figures: [label: string, value: string, detail: string, tone?: string][] = [
    [kind === "sale" ? "Invoice value" : "Bill value", rupees(bill.total), bill.gst ? "Including GST" : "Without GST"],
    [words.paid, rupees(bill.paid), bill.total ? `${Math.floor((bill.paid / bill.total) * 100)}% of the bill` : ""],
    ["Pending", rupees(bill.pending), bill.cancelled ? "Bill cancelled" : bill.pending ? `${days(daysBetween(bill.date, today()))} since billing` : "Nothing left to pay", bill.pending ? "text-wait" : undefined],
    ["Payment due", bill.due ? shortDate(bill.due) : "No date set", !bill.due || !bill.pending ? "" : late > 0 ? `${days(late)} overdue` : late ? `In ${days(-late)}` : "Today", bill.state === "Overdue" ? "text-danger" : undefined],
    ["Quantity", `${bags.toLocaleString("en-IN")} bags`, `${metricTons(bags)} MT, 50 kg bags`],
  ];
  const close = () => setOpen(null);

  return (
    <>
      <div className="print:hidden">
        <Breadcrumb parent={words.title} href={words.href} current={billRef(bill)} />
        <section className="mb-4 overflow-clip rounded-media bg-canvas shadow-card">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-media bg-band-blue text-primary"><Icon name={words.icon} className="size-5" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5"><h2 className="text-section">{billRef(bill)}</h2><BillBadge state={bill.state} /></div>
              <p className="text-cell text-ink-meta">{kind === "purchase" ? "Purchase bill" : bill.gst ? "Tax invoice" : "Invoice without GST"}, {shortDate(bill.date)}{cycleOf(bill) && `, cycle ${cycleOf(bill)}`}</p>
            </div>
            <div className="ml-auto flex flex-wrap gap-2.5">
              <button type="button" onClick={() => setOpen("delete")} className={`${secondaryClass} text-danger!`}><Icon name="delete" className="size-4" />Delete</button>
              {!bill.cancelled && <button type="button" onClick={() => setOpen("cancel")} className={`${secondaryClass} text-danger!`}><Icon name="cancel" className="size-4" />Cancel {kind}</button>}
              <button type="button" onClick={() => window.print()} className={secondaryClass}><Icon name="print" className="size-4" />Print {kind === "sale" ? "invoice" : "bill"}</button>
              {!bill.cancelled && <NotifyButton contact={contact} bill={bill} message={() => billMessage(bill, contact, lists, today())} notify={notify} />}
              {!bill.cancelled && <button type="button" onClick={() => setOpen("edit")} className={secondaryClass}><Icon name="edit" className="size-4" />Edit</button>}
            </div>
          </div>
          {/* Each figure draws its own top and left line. The first of each row is cut off by the edge */}
          <dl className="-mb-px -ml-px grid grid-cols-2 border-t border-line sm:grid-cols-3 xl:grid-cols-5">
            {figures.map(([label, value, detail, tone]) => (
              <div key={label} className="border-b border-l border-line px-5 py-3.5 max-sm:last:col-span-2">
                <dt className="text-helper text-ink-meta">{label}</dt>
                <dd className={`mt-0.5 text-section tabular-nums ${tone ?? "text-ink"}`}>{value}<span className="block text-helper font-normal text-ink-meta">{detail}</span></dd>
              </div>
            ))}
          </dl>
        </section>
        {kind === "sale" && !business.address && !business.phone && !business.gstin && <p className="mb-4 rounded-control bg-wait-soft px-4 py-3 text-cell text-wait">Your address, phone and GSTIN are not on the printed invoice yet. <Link href="/trading/settings" className="font-semibold underline">Add them in Settings</Link></p>}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0 space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Panel title={kind === "sale" ? "Bill to" : "Bill from"}>
                <div className="border-t border-line p-5">
                  <Link href={`${words.people}/${contact.id}`} className="text-body font-semibold text-primary-deep hover:underline">{contact.name}</Link>
                  <p className="mb-4 text-cell text-ink-meta">{[contact.type, contact.address, contact.city].filter(Boolean).join(", ")}</p>
                  <Facts facts={[["Contact person", contact.contact], ["Phone", formatPhone(contact.phone)], ["GSTIN", contact.gstin], [account.advance ? "In advance" : kind === "sale" ? "Total they owe" : "Total we owe", rupees(account.advance || account.due)]]} />
                </div>
              </Panel>
              <Panel title={kind === "sale" ? "Dispatch" : "Delivery"}>
                <div className="border-t border-line p-5">
                  <Facts
                    facts={[
                      ["Vehicle number", bill.vehicle && formatVehicle(bill.vehicle)],
                      ["Load", `${bags.toLocaleString("en-IN")} bags, ${metricTons(bags)} MT`],
                      ["Freight and loading", bill.freight ? rupees(bill.freight) : ""],
                      ...(bill.gst ? [["Supply", bill.igst ? "Other state, IGST" : "Within state, CGST and SGST"] as [string, string]] : []),
                      ...(kind === "purchase" ? [["Supplier's bill", bill.number] as [string, string]] : []),
                      ["Note", bill.note],
                    ]}
                  />
                </div>
              </Panel>
            </div>
            <DataTable
              title="Products"
              noun={["product", "products"]}
              icon="product"
              rows={bill.items.map((item, i) => ({ ...item, id: i + 1, amount: lines[i] }))}
              columns={[
                { label: "Product", cell: ({ name }) => <span title={name}>{name}</span>, value: ({ name }) => name },
                ...(bill.gst ? [{ label: "HSN", cell: ({ hsn }: Item) => hsn || "–", value: ({ hsn }: Item) => hsn }] : []),
                { label: "Bags", cell: ({ bags }) => bags.toLocaleString("en-IN"), value: ({ bags }) => bags, right: true },
                { label: "Weight in MT", cell: ({ bags }) => metricTons(bags), value: ({ bags }) => metricTons(bags), right: true },
                { label: "Rate per bag", cell: ({ rate }) => `₹${two.format(rate)}`, value: ({ rate }) => rate, right: true },
                ...(bill.gst ? [{ label: "GST", cell: ({ gst }: Item) => `${gst}%`, value: ({ gst }: Item) => gst, right: true }] : []),
                { label: "Amount", cell: ({ amount }) => <span className="font-semibold text-ink">₹{two.format(amount)}</span>, value: ({ amount }) => amount, right: true },
              ]}
              name={({ name }) => name}
              emptyHint=""
            />
            {kind === "purchase" && !bill.cancelled && (
              <DataTable
                title={`Sold to, ${sold.toLocaleString("en-IN")} of ${bags.toLocaleString("en-IN")} bags`}
                noun={["sale", "sales"]}
                icon="invoice"
                rows={deals}
                columns={[soldTo(nameOf), ...(new Set(bill.items.map(({ productId }) => productId)).size > 1 ? [{ label: "Product", cell: ({ lot }: Deal) => lot.name, value: ({ lot }: Deal) => lot.name }] : []), BAGS, SOLD_AT, PROFIT, RECEIVED]}
                name={({ id: row }) => String(row)}
                emptyHint=""
                onAdd={sold < bags ? () => setOpen("sell") : undefined}
                addLabel="Sell"
              />
            )}
            {kind === "sale" && deals.length > 0 && (
              <DataTable
                title="Bought from"
                noun={["purchase", "purchases"]}
                icon="bag"
                rows={deals}
                columns={[
                  { label: "Supplier", cell: ({ lot }) => <TwoLines top={nameOf(lot.purchase)} below={<><Link href={`/trading/purchases/${lot.purchase.id}`} className="text-primary-deep hover:underline">{billRef(lot.purchase)}</Link>, {shortDate(lot.purchase.date)}</>} />, value: ({ lot }) => nameOf(lot.purchase) },
                  { label: "Product", cell: ({ lot }) => lot.name, value: ({ lot }) => lot.name },
                  BAGS,
                  { label: "Bought at", cell: ({ lot }) => `₹${two.format(lot.rate)}`, value: ({ lot }) => lot.rate, right: true },
                  SOLD_AT,
                  PROFIT,
                ]}
                name={({ id: row }) => String(row)}
                emptyHint=""
              />
            )}
          </div>
          <Panel title="Payment">
            <div className="border-t border-line p-5">
              <dl className="space-y-2 text-cell tabular-nums">
                <div className="flex justify-between gap-3"><dt className="text-ink-meta">Goods</dt><dd className="text-ink">₹{two.format(lines.reduce((sum, line) => sum + line, 0))}</dd></div>
                {summaryOf(bill).map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-ink-meta">{label}</dt><dd className="text-ink">{value.startsWith("-") ? `-₹${value.slice(1)}` : `₹${value}`}</dd></div>)}
                <div className="flex justify-between gap-3 border-t border-line pt-2.5 text-body font-semibold text-ink"><dt>Total</dt><dd>{rupees(bill.total)}</dd></div>
                {!bill.cancelled && (
                  <>
                    <div className="flex justify-between gap-3"><dt className="text-ink-meta">{words.paid}</dt><dd className="font-medium text-ok">{rupees(bill.paid)}</dd></div>
                    <div className="flex justify-between gap-3 font-semibold"><dt className="text-ink">Pending</dt><dd className={bill.pending ? "text-wait" : "text-ink"}>{rupees(bill.pending)}</dd></div>
                  </>
                )}
              </dl>
              {!bill.cancelled && (
                <div className="mt-5 grid gap-2.5">
                  {bill.pending > 0 && <Button onClick={() => setOpen("pay")}><Icon name="rupee" className="size-4" />Record payment</Button>}
                  <button type="button" onClick={() => setOpen("history")} className={secondaryClass}><Icon name="ledger" className="size-4" />Payment history</button>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>
      <div className="hidden print:block"><Invoice bill={bill} contact={contact} business={business} money={bill} /></div>
      {open === "edit" && <BillForm kind={kind} bill={bill} onSaved={notify} onClose={close} />}
      {open === "sell" && <BillForm kind="sale" from={bill} onSaved={notify} onClose={close} />}
      {open === "delete" && <DeleteBill bill={bill} onDone={() => router.push(words.href)} onClose={close} />}
      {open === "cancel" && <CancelBill bill={bill} onDone={notify} onClose={close} />}
      {open === "history" && (
        <Dialog title={`Payment history, ${billRef(bill)}`} size="wide" onClose={close}>
          {(shut) => (
            <div className="overflow-y-auto">
              <DataTable
                noun={["payment", "payments"]}
                icon="rupee"
                rows={paymentsOn(bill, contact, bills, payments)}
                columns={[
                  { label: "Payment", cell: ({ id }) => receiptRef(id), value: ({ id }) => receiptRef(id) },
                  { label: "Date", cell: ({ payment }) => shortDate(payment.date), value: ({ payment }) => payment.date },
                  { label: "Paid by", cell: ({ payment: { mode, reference } }) => (reference ? <TwoLines top={mode} below={reference} /> : mode), value: ({ payment }) => payment.mode },
                  { label: "Payment amount", cell: ({ payment }) => rupees(payment.amount), value: ({ payment }) => payment.amount, right: true },
                  { label: "Used on this bill", cell: ({ used }) => <span className="font-semibold text-ink">{rupees(used)}</span>, value: ({ used }) => used, right: true },
                  { label: "Pending after", cell: ({ left }) => rupees(left), value: ({ left }) => left, right: true },
                ]}
                name={({ id }) => receiptRef(id)}
                emptyHint="Payments clear the oldest bills first."
                action={({ payment }) => <PaymentButtons payment={payment} onSaved={(message) => { notify(message); shut(); }} />}
              />
            </div>
          )}
        </Dialog>
      )}
      {open === "pay" && <PaymentForm contact={contact} onSaved={notify} onClose={close} />}
      {toast}
    </>
  );
}
