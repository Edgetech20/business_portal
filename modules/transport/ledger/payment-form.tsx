"use client";

import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, type FieldProps, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { rupees } from "@/lib/format";
import { readAmount } from "../bookings/booking";
import { useTransport } from "../store";
import { canReverse, MODES, paymentRef, today, type Payment } from "./ledger";

/** Something a payment can be put against, with what is left on it. */
export type PaymentItem = { transporterId: number; trip: number; due: number; label: string };

type FormProps = {
  title: string;
  /** Empty until `children` has been used to choose the transporter. */
  items: PaymentItem[];
  /** `id` is the new entry's. */
  onSaved: (message: string, id: number) => void;
  onClose: () => void;
  /** Fields above the payment, including one named "transporterId" to choose who paid. */
  children?: (field: (name: string) => FieldProps) => ReactNode;
};

export function PaymentForm({ title, items, onSaved, onClose, children }: FormProps) {
  const { send } = useTransport();
  // Belongs to one list of items, so choosing someone else starts again from the first
  const list = items[0] ? String(items[0].transporterId) : "";
  const [chosen, setChosen] = useState({ list, index: 0 });
  const item = items[chosen.list === list ? chosen.index : 0] as PaymentItem | undefined;

  async function save(values: FormValues) {
    const { transporterId = 0, trip = 0 } = item ?? {};
    const { id, errors } = await send("POST", "/payments", { ...values, transporterId: String(transporterId), trip: String(trip) });
    if (id) onSaved(`${rupees(readAmount(values.amount))} received`, id);
    return errors;
  }

  return (
    <FormDialog title={title} submitLabel="Save payment" onSubmit={save} onClose={onClose}>
      {(field) => (
        <>
          {children?.(field)}
          <div className="sm:col-span-2">
            <SelectField key={list} name="item" label="Payment for" onChange={(value) => setChosen({ list, index: Number(value) })} options={items.length ? items.map(({ label }, i) => [String(i), label]) : [["", "–"]]} />
          </div>
          <Field {...field("amount")} label="Amount in ₹" inputMode="numeric" maxLength={14} hint={item && `${rupees(item.due)} left`} autoFocus={!children} />
          <Field {...field("date")} label="Date" type="date" defaultValue={today()} max={today()} />
          <SelectField {...field("mode")} label="Paid by" options={MODES.map((mode) => [mode, mode])} />
          <Field {...field("reference")} label="Reference number (optional)" maxLength={40} />
        </>
      )}
    </FormDialog>
  );
}

/** Payment number, with a badge once it has been reversed. */
export function PaymentName({ payment }: { payment: Payment }) {
  const { payments } = useTransport();
  return (
    <span className="inline-flex items-center gap-2">
      {paymentRef(payment.id)}
      {!payment.reverses && !canReverse(payment, payments) && <Badge tone="neutral">Reversed</Badge>}
    </span>
  );
}

/** Row button that cancels a payment entered by mistake. Nothing is shown when it cannot be reversed. */
export function ReverseButton({ payment, onSaved }: { payment: Payment; onSaved: (message: string, id: number) => void }) {
  const { payments, send } = useTransport();
  const [open, setOpen] = useState(false);
  const ref = paymentRef(payment.id);
  if (!canReverse(payment, payments)) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Reverse ${ref}`} title="Reverse" className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-danger-soft hover:text-danger">
        <Icon name="undo" className="size-4" />
      </button>
      {open && (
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
            onClose={() => setOpen(false)}
          />
        </div>
      )}
    </>
  );
}
