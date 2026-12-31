"use client";

import { useState } from "react";
import { ConfirmDialog, FormDialog, SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/data-table";
import { rupees } from "@/lib/format";
import { MODES, today } from "../../transport/ledger/ledger";
import { readRupees } from "../contacts/contact";
import type { TradeContact } from "../lists";
import { useTrading } from "../store";
import { canReverse, receiptRef, settle, type Payment } from "./payment";

/** One sum from a customer or to a supplier. Leave out `contact` to choose who. */
export function PaymentForm({ contact: fixed, onSaved, onClose }: { contact?: TradeContact; onSaved: (message: string, id: number) => void; onClose: () => void }) {
  const { contacts, bills, payments, send } = useTrading();
  const [side, setSide] = useState<TradeContact["kind"]>(fixed?.kind ?? "customer");
  const [chosen, setChosen] = useState(fixed?.id ?? 0);
  const contact = contacts.find(({ id }) => id === chosen);
  const money = contact && settle(contact, bills, payments);
  const from = side === "customer";

  return (
    <FormDialog
      title={fixed ? (from ? "Payment received" : "Payment made") : "Record payment"}
      submitLabel="Save payment"
      onSubmit={async (values) => {
        const { id, errors } = await send("POST", "/payments", { ...values, contactId: String(chosen) });
        if (id) onSaved(`${rupees(readRupees(values.amount))} ${from ? "received" : "paid"}`, id);
        return errors;
      }}
      onClose={onClose}
    >
      {(field) => {
        const who = field("contactId");
        return (
          <>
            {!fixed && (
              <>
                <SelectField label="Type" name="side" defaultValue={side} options={[["customer", "Received from customer"], ["supplier", "Paid to supplier"]]} onChange={(value) => { setSide(value as TradeContact["kind"]); setChosen(0); who.onChange(); }} />
                <SelectField key={side} {...who} label={from ? "Customer" : "Supplier"} options={[["", `Choose a ${side}`], ...contacts.filter((one) => one.kind === side && one.active).map(({ id, name }): [string, string] => [String(id), name])]} onChange={(value) => { who.onChange(); setChosen(Number(value)); }} />
              </>
            )}
            <Field {...field("amount")} label="Amount in ₹" inputMode="numeric" maxLength={14} hint={money && (money.due ? `${rupees(money.due)} pending. The oldest bills are cleared first.` : money.advance ? `Nothing pending, ${rupees(money.advance)} in advance.` : "Nothing pending. This will be an advance.")} autoFocus={Boolean(fixed)} />
            <Field {...field("date")} label="Date" type="date" defaultValue={today()} max={today()} />
            <SelectField {...field("mode")} label="Paid by" options={MODES.map((mode) => [mode, mode])} />
            <Field {...field("reference")} label="Reference number" maxLength={40} />
          </>
        );
      }}
    </FormDialog>
  );
}

/** Payment number, with a badge once it has been reversed. */
export function PaymentName({ payment }: { payment: Payment }) {
  const { payments } = useTrading();
  return (
    <span className="inline-flex items-center gap-2">
      {receiptRef(payment.id)}
      {!payment.reverses && !canReverse(payment, payments) && <Badge tone="neutral">Reversed</Badge>}
    </span>
  );
}

const ROW_BUTTON = "inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-danger-soft hover:text-danger";
/** Row buttons for a payment entered by mistake: Reverse, while it can be, and Delete. `onSaved` gets no id after a delete. */
export function PaymentButtons({ payment, onSaved }: { payment: Payment; onSaved: (message: string, id: number) => void }) {
  const { payments, send } = useTrading();
  const [open, setOpen] = useState<"reverse" | "delete" | null>(null);
  const ref = receiptRef(payment.id);
  const reversal = payments.find(({ reverses }) => reverses === payment.id);
  return (
    <>
      {canReverse(payment, payments) && <button type="button" onClick={() => setOpen("reverse")} aria-label={`Reverse ${ref}`} title="Reverse" className={ROW_BUTTON}><Icon name="undo" className="size-4" /></button>}
      <button type="button" onClick={() => setOpen("delete")} aria-label={`Delete ${ref}`} title="Delete" className={ROW_BUTTON}><Icon name="delete" className="size-4" /></button>
      {open === "delete" && (
        <div className="text-left whitespace-normal">
          <ConfirmDialog
            title="Delete this payment?"
            message={`${ref} of ${rupees(payment.amount)} ${reversal ? `and its reversal ${receiptRef(reversal.id)} ` : ""}will be removed for good. ${payment.reverses ? `${receiptRef(payment.reverses)} will count again` : "The balance and bills change as if it was never entered"}. This cannot be undone.`}
            confirm={{
              label: "Delete payment",
              danger: true,
              run: async () => {
                await send("DELETE", `/payments/${payment.id}`);
                onSaved(`${ref} deleted`, 0);
              },
            }}
            onClose={() => setOpen(null)}
          />
        </div>
      )}
      {open === "reverse" && (
        <div className="text-left whitespace-normal">
          <ConfirmDialog
            title="Reverse this payment?"
            message={`${ref} of ${rupees(payment.amount)} stays in the ledger, and an opposite entry cancels it. Use this when a payment was entered by mistake.`}
            confirm={{
              label: "Reverse payment",
              danger: true,
              run: async () => {
                const { id } = await send("POST", `/payments/${payment.id}/reverse`);
                onSaved(`${ref} reversed`, id);
              },
            }}
            onClose={() => setOpen(null)}
          />
        </div>
      )}
    </>
  );
}
