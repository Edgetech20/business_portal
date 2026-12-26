"use client";

import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { rupees } from "@/lib/format";
import { Cards } from "../ledger/cards";
import { paymentRef, tripRef, type Payment, type TripMoney } from "../ledger/ledger";
import { shortDate } from "../ledger/ledger-page";
import { PaymentForm, PaymentName, ReverseButton, type PaymentItem } from "../ledger/payment-form";
import { useTransport } from "../store";
import { stateOf } from "./brokerage";

const detail = ({ reverses, mode, reference }: Payment) => (reverses ? `Reversal of ${paymentRef(reverses)}` : [mode, reference].filter(Boolean).join(", "));
const COLUMNS: Column<Payment>[] = [
  { label: "Entry", cell: (payment) => <PaymentName payment={payment} />, value: ({ id }) => paymentRef(id) },
  { label: "Date", cell: ({ date }) => shortDate(date), value: ({ date }) => date },
  { label: "Details", cell: detail, value: detail },
  { label: "Amount", cell: ({ amount }) => <span className="font-semibold text-ink">{rupees(amount)}</span>, value: ({ amount }) => amount, right: true },
];

/** What a payment for this trip would be put against. */
export const tripItem = ({ id, transporterId, pending }: TripMoney): PaymentItem => ({ transporterId, trip: id, due: pending, label: `Brokerage on ${tripRef(id)}` });

/** Brokerage on one booking and every payment towards it. */
export function BookingBrokerage({ trip, notify }: { trip: TripMoney; notify: (message: string) => void }) {
  const { transporters, payments } = useTransport();
  const [paying, setPaying] = useState(false);
  const disputed = stateOf(trip) === "Disputed";
  return (
    <>
      <Cards
        cards={[
          ["Brokerage", trip.brokerage, `From ${transporters.find(({ id }) => id === trip.transporterId)?.name}`],
          ["Received", trip.received, "From the transporter"],
          [disputed ? "Disputed" : "Pending", trip.pending, disputed ? (trip.dispute ?? "") : trip.pending > 0 ? "Still left" : "Nothing left"],
        ]}
      />
      <DataTable
        title="Brokerage received"
        noun={["payment", "payments"]}
        icon="rupee"
        rows={payments.filter((one) => one.trip === trip.id)}
        columns={COLUMNS}
        name={({ id }) => paymentRef(id)}
        emptyHint="Record what the transporter pays for this trip."
        onAdd={trip.pending > 0 ? () => setPaying(true) : undefined}
        addLabel="Record payment"
        action={(payment) => <ReverseButton payment={payment} onSaved={notify} />}
      />
      {paying && <PaymentForm title={`Record payment, ${tripRef(trip.id)}`} items={[tripItem(trip)]} onSaved={notify} onClose={() => setPaying(false)} />}
    </>
  );
}
