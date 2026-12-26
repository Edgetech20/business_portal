"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, DataTable } from "@/components/ui/data-table";
import { SelectField, ViewDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { openItems, paymentRef, tripRef, type Payment } from "../ledger/ledger";
import { shortDate, TwoLines } from "../ledger/ledger-page";
import { PaymentForm, PaymentName, ReverseButton } from "../ledger/payment-form";
import { useTransport } from "../store";

const LINK = "text-primary-deep hover:underline";
const typeOf = ({ reverses }: Payment) => (reverses ? "Reversal" : "Received");
const TypeBadge = ({ payment }: { payment: Payment }) => <Badge tone={payment.reverses ? "neutral" : "ok"}>{typeOf(payment)}</Badge>;
const against = ({ trip }: Payment) => (trip ? tripRef(trip) : "Opening balance");
const paidBy = ({ reverses, mode }: Payment) => (reverses ? `Cancels ${paymentRef(reverses)}` : mode);

/** All brokerage received from transporters. A wrong one is reversed, never edited or deleted. */
export function PaymentsPage() {
  const { transporters, payments } = useTransport();
  const [open, setOpen] = useState<"add" | Payment | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const nameOf = ({ transporterId }: Payment) => transporters.find(({ id }) => id === transporterId)?.name ?? "";
  const close = () => setOpen(null);
  const saved = (message: string, id: number) => {
    setAdded(id);
    notify(message);
  };

  return (
    <>
      <DataTable
        noun={["payment", "payments"]}
        icon="rupee"
        rows={payments}
        columns={[
          { label: "Payment", cell: (row) => <PaymentName payment={row} />, value: ({ id }) => paymentRef(id), compare: (a, b) => b.date.localeCompare(a.date) || b.id - a.id },
          { label: "Date", cell: ({ date }) => shortDate(date), value: ({ date }) => date },
          { label: "Type", cell: (row) => <TypeBadge payment={row} />, value: typeOf },
          { label: "Transporter", cell: (row) => <Link href={`/transport/ledger/${row.transporterId}`} className="hover:text-primary-deep hover:underline">{nameOf(row)}</Link>, value: nameOf, compare: (a, b) => nameOf(a).localeCompare(nameOf(b)) },
          { label: "For", cell: (row) => (row.trip ? <Link href={`/transport/transport-bookings/${row.trip}?tab=brokerage`} className={LINK}>{against(row)}</Link> : against(row)), value: against },
          { label: "Paid by", cell: (row) => (row.reference ? <TwoLines top={paidBy(row)} below={row.reference} /> : paidBy(row)), value: (row) => [paidBy(row), row.reference].filter(Boolean).join(", ") },
          { label: "Amount", cell: ({ amount }) => <span className="font-semibold text-ink">{rupees(amount)}</span>, value: ({ amount }) => amount, compare: (a, b) => a.amount - b.amount, right: true },
        ]}
        name={({ id }) => paymentRef(id)}
        emptyHint="Record the brokerage transporters pay you."
        search={{ hint: "Search payment, name or trip", text: (row) => [paymentRef(row.id), nameOf(row), against(row), paidBy(row), row.reference].join(" ") }}
        filter={{
          label: "All payments",
          options: [["Received", "Received"], ["Reversal", "Reversals"]],
          match: (row, choice) => typeOf(row) === choice,
        }}
        date={({ date }) => date}
        exportName="payments"
        added={added}
        onAdd={() => setOpen("add")}
        addLabel="Record payment"
        view={setOpen}
        action={(row) => <ReverseButton payment={row} onSaved={saved} />}
      />
      {open === "add" && <NewPayment onSaved={saved} onClose={close} />}
      {open && open !== "add" && (
        <ViewDialog
          title={paymentRef(open.id)}
          onClose={close}
          facts={[
            ["Type", <TypeBadge key="type" payment={open} />],
            ["Amount", rupees(open.amount)],
            ["Transporter", nameOf(open)],
            ["Date", shortDate(open.date)],
            ["For", against(open)],
            [open.reverses ? "Reversal" : "Paid by", paidBy(open)],
            ["Reference number", open.reference],
          ]}
        />
      )}
      {toast}
    </>
  );
}

/** Asks who paid, then what it is for. Only transporters with brokerage left are offered. */
function NewPayment({ onSaved, onClose }: { onSaved: (message: string, id: number) => void; onClose: () => void }) {
  const { transporters, trips, payments } = useTransport();
  const [transporterId, setTransporterId] = useState(0);
  const owing = transporters.map((one) => ({ ...one, items: openItems(one, trips, payments) })).filter(({ items }) => items.length);
  const items = (owing.find(({ id }) => id === transporterId)?.items ?? []).map((item) => ({ ...item, transporterId, label: `${item.trip ? tripRef(item.trip) : "Opening balance"}, ${rupees(item.due)} left` }));

  return (
    <PaymentForm title="Record payment" items={items} onSaved={onSaved} onClose={onClose}>
      {(field) => {
        const choice = field("transporterId");
        return (
          <div className="sm:col-span-2">
            <SelectField
              {...choice}
              label="Transporter"
              options={[["", owing.length ? "Choose a transporter" : "Nothing left to receive"], ...owing.map(({ id, name }): [string, string] => [String(id), name])]}
              onChange={(value) => {
                choice.onChange();
                setTransporterId(Number(value));
              }}
            />
          </div>
        );
      }}
    </PaymentForm>
  );
}
