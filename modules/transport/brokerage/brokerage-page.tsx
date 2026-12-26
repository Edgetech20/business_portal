"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { Cards } from "../ledger/cards";
import { partyNames, routeOf, tripMoney, tripRef } from "../ledger/ledger";
import { PartyNames, shortDate, TwoLines } from "../ledger/ledger-page";
import { useTransport } from "../store";
import { formatVehicle } from "../transporters/transporter";
import { PaymentForm } from "../ledger/payment-form";
import { tripItem } from "./booking-brokerage";
import { stateOf, STATES, totals, type Share } from "./brokerage";
import { BrokerageBadge } from "./brokerage-badge";

const BOOKINGS = "/transport/transport-bookings";

/** What is earned on each booking that has a lorry, and how much of it has come in. */
export function BrokeragePage() {
  const { parties, transporters, trips, payments, send } = useTransport();
  const [open, setOpen] = useState<Share | null>(null);
  const [paying, setPaying] = useState<Share | null>(null);
  const [toast, notify] = useToast();
  const party = (trip: Share) => partyNames(trip, parties);
  const transporter = ({ transporterId }: Share) => transporters.find(({ id }) => id === transporterId)?.name ?? "";
  const rows = trips
    .filter(({ transporterId }) => transporterId)
    .map((trip) => tripMoney(trip, payments))
    .map((trip) => ({ ...trip, state: stateOf(trip) }));
  const amount = (label: string, key: "brokerage" | "received" | "pending", strong?: boolean): Column<Share> => ({
    label,
    cell: (row) => (strong ? <span className="font-semibold text-ink">{rupees(row[key])}</span> : rupees(row[key])),
    value: (row) => row[key],
    compare: (a, b) => a[key] - b[key],
    right: true,
  });

  return (
    <>
      <DataTable
        noun={["booking", "bookings"]}
        icon="brokerage"
        rows={rows}
        above={(found) => {
          const { earned, received, pending, disputed } = totals(found);
          return (
            <Cards
              cards={[
                ["Total earned", earned, `On ${found.length} ${found.length === 1 ? "booking" : "bookings"}`],
                ["Received", received, "Paid by transporters"],
                ["Pending", pending, "Still to come from transporters"],
                ["Disputed", disputed, "Held up by a dispute"],
              ]}
            />
          );
        }}
        columns={[
          { label: "Booking", cell: ({ id, date }) => <TwoLines top={<Link href={`${BOOKINGS}/${id}?tab=brokerage`} className="text-primary-deep hover:underline">{tripRef(id)}</Link>} below={shortDate(date)} />, value: ({ id }) => tripRef(id), compare: (a, b) => b.id - a.id },
          { label: "Party", cell: (row) => <TwoLines top={<PartyNames trip={row} />} below={routeOf(row)} />, value: party, compare: (a, b) => party(a).localeCompare(party(b)) },
          { label: "Transporter", cell: (row) => <TwoLines top={transporter(row)} below={formatVehicle(row.vehicle)} />, value: transporter },
          amount("Brokerage", "brokerage", true),
          amount("Received", "received"),
          amount("Pending", "pending"),
          { label: "Status", cell: ({ state }) => <BrokerageBadge status={state} />, value: ({ state }) => state },
        ]}
        name={({ id }) => tripRef(id)}
        emptyHint="Brokerage appears here once a lorry is booked for an order."
        search={{ hint: "Search booking, party or vehicle", text: (row) => [tripRef(row.id), party(row), transporter(row), row.vehicle, formatVehicle(row.vehicle), routeOf(row)].join(" ") }}
        filter={{ label: "All statuses", options: STATES.map((state) => [state, state]), match: ({ state }, choice) => state === choice }}
        date={({ date }) => date}
        exportName="brokerage"
        view={BOOKINGS}
        action={(row) =>
          row.pending > 0 && (
            <>
            <button type="button" onClick={() => setPaying(row)} aria-label={`Record payment for ${tripRef(row.id)}`} title="Record payment" className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-band-blue hover:text-primary-deep">
              <Icon name="rupee" className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(row)}
              aria-label={`${row.state === "Disputed" ? "Dispute on" : "Mark disputed,"} ${tripRef(row.id)}`}
              title={row.state === "Disputed" ? `Dispute: ${row.dispute}` : "Mark disputed"}
              className={`inline-flex size-9 items-center justify-center rounded-control transition-colors hover:bg-danger-soft hover:text-danger ${row.state === "Disputed" ? "text-danger" : "text-ink-meta"}`}
            >
              <Icon name="flag" className="size-4" />
            </button>
            </>
          )
        }
      />
      {paying && <PaymentForm title={`Record payment, ${tripRef(paying.id)}`} items={[tripItem(paying)]} onSaved={notify} onClose={() => setPaying(null)} />}
      {open && open.state !== "Disputed" && (
        <FormDialog
          title={`Mark disputed, ${tripRef(open.id)}`}
          submitLabel="Mark disputed"
          onSubmit={async (values) => {
            const { id, errors } = await send("PUT", `/trips/${open.id}/dispute`, values);
            if (id) notify(`${tripRef(id)} marked disputed`);
            return errors;
          }}
          onClose={() => setOpen(null)}
        >
          {(field) => (
            <div className="sm:col-span-2">
              <Field {...field("reason")} label="Reason" hint={`${rupees(open.pending)} of brokerage will move from pending to disputed.`} maxLength={200} autoFocus />
            </div>
          )}
        </FormDialog>
      )}
      {open?.state === "Disputed" && (
        <ConfirmDialog
          title={`Dispute on ${tripRef(open.id)}`}
          message={`${rupees(open.pending)} is held up. Reason: ${open.dispute}`}
          confirm={{
            label: "Mark settled",
            run: async () => {
              await send("DELETE", `/trips/${open.id}/dispute`);
              notify(`Dispute on ${tripRef(open.id)} settled`);
            },
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {toast}
    </>
  );
}
