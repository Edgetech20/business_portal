"use client";

import Link from "next/link";
import { useState } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DataTable, type Column } from "@/components/ui/data-table";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { NotFound } from "../contacts";
import { useTransport } from "../store";
import { account, openItems, statement, tripRef, type Entry } from "./ledger";
import { formatVehicle } from "../transporters/transporter";
import { Cards } from "./cards";
import { shortDate } from "./ledger-page";
import { PaymentForm, PaymentName, ReverseButton } from "./payment-form";

/** Every brokerage entry for one transporter with the balance after each. */
export function StatementPage({ id }: { id: number }) {
  const { transporters, trips, payments } = useTransport();
  const [paying, setPaying] = useState(false);
  const [toast, notify] = useToast();
  const transporter = transporters.find((one) => one.id === id);
  if (!transporter) return <NotFound side="transporter" />;

  const { opening, earned, received, due, trips: count } = account(transporter, trips, payments);
  const items = openItems(transporter, trips, payments).map((item) => ({ ...item, transporterId: id, label: item.trip ? `Trip ${tripRef(item.trip)}` : "Opening balance" }));
  const blank = (amount: number) => (amount ? rupees(amount) : "");

  const columns: Column<Entry>[] = [
    { label: "Entry", cell: ({ title, trip, payment }) => (payment ? <PaymentName payment={payment} /> : trip ? <Link href={`/transport/transport-bookings/${trip}?tab=brokerage`} className="text-primary-deep hover:underline">{title}</Link> : title), value: ({ title }) => title },
    { label: "Date", cell: ({ date }) => (date ? shortDate(date) : ""), value: ({ date }) => date },
    { label: "Vehicle no.", cell: ({ vehicle }) => formatVehicle(vehicle), value: ({ vehicle }) => formatVehicle(vehicle) },
    { label: "Details", cell: ({ detail }) => detail, value: ({ detail }) => detail },
    { label: "Brokerage", cell: (row) => blank(row.earned), value: (row) => row.earned, right: true },
    { label: "Received", cell: (row) => blank(row.received), value: (row) => row.received, right: true },
    { label: "Balance", cell: ({ balance }) => <span className="font-semibold text-ink">{rupees(balance)}</span>, value: ({ balance }) => balance, right: true },
  ];

  return (
    <>
      <Breadcrumb parent="Brokerage Ledger" href="/transport/ledger" current={transporter.name} />
      <Cards
        cards={[
          ["Opening balance", opening, "What they already owed"],
          ["Brokerage", earned, `On ${count} ${count === 1 ? "trip" : "trips"}`],
          ["Received", received, "From this transporter"],
          ["To receive", due, due > 0 ? "Still left" : "Nothing left"],
        ]}
      />
      <DataTable
        title={transporter.name}
        noun={["entry", "entries"]}
        icon="ledger"
        rows={statement(transporter, trips, payments)}
        columns={columns}
        name={({ title }) => title}
        emptyHint=""
        search={{ hint: "Search entry or vehicle", text: ({ title, detail, vehicle }) => [title, detail, vehicle, formatVehicle(vehicle)].join(" ") }}
        exportName={`ledger-${transporter.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
        onAdd={items.length ? () => setPaying(true) : undefined}
        addLabel="Record payment"
        action={({ payment }) => payment && <ReverseButton payment={payment} onSaved={notify} />}
      />
      {paying && <PaymentForm title="Brokerage received" items={items} onSaved={notify} onClose={() => setPaying(false)} />}
      {toast}
    </>
  );
}
