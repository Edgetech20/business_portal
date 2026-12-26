"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { partyNames, routeOf, tripMoney, tripRef, type TripMoney } from "../ledger/ledger";
import { PartyNames, shortDate, TwoLines } from "../ledger/ledger-page";
import { TripBadge } from "../ledger/trip-badge";
import { useTransport } from "../store";
import { formatVehicle } from "../transporters/transporter";
import { DeleteBooking } from "./delete-booking";

// Loaded when first opened, because it brings the map with it
const BookingForm = dynamic(() => import("./booking-form").then((file) => file.BookingForm));
const PAGE = "/transport/transport-bookings";

export function BookingList() {
  const { parties, transporters, trips, payments } = useTransport();
  const [open, setOpen] = useState<"add" | TripMoney | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const party = (trip: TripMoney) => partyNames(trip, parties);
  const transporter = ({ transporterId }: TripMoney) => transporters.find(({ id }) => id === transporterId)?.name ?? "";
  const amount = (label: string, key: "brokerage" | "received" | "pending"): Column<TripMoney> => ({
    label,
    cell: (row) => (row.transporterId ? rupees(row[key]) : "–"),
    value: (row) => row[key],
    compare: (a, b) => a[key] - b[key],
    right: true,
  });

  return (
    <>
      <DataTable
        noun={["booking", "bookings"]}
        icon="truck"
        rows={trips.map((trip) => tripMoney(trip, payments))}
        columns={[
          { label: "Booking", cell: ({ id, date }) => <TwoLines top={<Link href={`${PAGE}/${id}`} className="text-primary-deep hover:underline">{tripRef(id)}</Link>} below={shortDate(date)} />, value: ({ id }) => tripRef(id), compare: (a, b) => b.id - a.id },
          { label: "Party", cell: (row) => <TwoLines top={<PartyNames trip={row} />} below={routeOf(row)} />, value: party, compare: (a, b) => party(a).localeCompare(party(b)) },
          { label: "Lorry", cell: (row) => (row.transporterId ? <TwoLines top={formatVehicle(row.vehicle)} below={transporter(row)} /> : <span className="font-medium text-wait">Not booked</span>), value: ({ vehicle }) => vehicle },
          amount("Brokerage", "brokerage"),
          amount("Received", "received"),
          amount("Pending", "pending"),
          { label: "Status", cell: ({ status }) => <TripBadge status={status} />, value: ({ status }) => status },
        ]}
        name={({ id }) => tripRef(id)}
        emptyHint="Add the first order a party gives you."
        search={{ hint: "Search booking, party or vehicle", text: (row) => [tripRef(row.id), party(row), transporter(row), row.vehicle, formatVehicle(row.vehicle), routeOf(row), ...row.loads.map(({ material }) => material)].join(" ") }}
        filter={{
          label: "All bookings",
          options: [["none", "Lorry not booked"], ["shared", "Several loads"], ["Pending", "Pending"], ["In transit", "In transit"], ["Completed", "Completed"]],
          match: ({ status, transporterId, loads }, choice) => (choice === "none" ? !transporterId : choice === "shared" ? loads.length > 1 : status === choice),
        }}
        date={({ date }) => date}
        exportName="transport-bookings"
        added={added}
        onAdd={() => setOpen("add")}
        addLabel="New booking"
        view={PAGE}
        onDelete={setOpen}
      />
      {open === "add" && (
        <BookingForm
          onSaved={(message, id) => {
            setAdded(id);
            notify(message);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open && open !== "add" && <DeleteBooking trip={open} onDone={notify} onClose={() => setOpen(null)} />}
      {toast}
    </>
  );
}
