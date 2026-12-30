"use client";

import Link from "next/link";
import { DataTable, type Column } from "@/components/ui/data-table";
import { formatDate, rupees } from "@/lib/format";
import { useTransport } from "../store";
import { formatVehicle } from "../transporters/transporter";
import { account, partyIds, type Trip } from "./ledger";

export const shortDate = (date: string) => formatDate(date, { day: "numeric", month: "short", year: "numeric" });

/** The companies on a trip, one to a line. `href` makes each a link, and is followed by its number. */
export function PartyNames({ trip, href, className = "text-primary-deep hover:underline" }: { trip: Trip; href?: string; className?: string }) {
  const { parties } = useTransport();
  return partyIds(trip).map((partyId) => {
    const name = parties.find(({ id }) => id === partyId)?.name ?? "";
    return <span key={partyId} title={name} className="block truncate">{href ? <Link href={`${href}/${partyId}`} className={className}>{name}</Link> : name}</span>;
  });
}

/** Amount still open: amber while something is left, green once it is settled. */
const Due = ({ amount }: { amount: number }) => <span className={`font-semibold ${amount > 0 ? "text-wait" : "text-ok"}`}>{rupees(amount)}</span>;

export const TwoLines = ({ top, below }: { top: React.ReactNode; below: React.ReactNode }) => (
  <>
    <span className="block truncate text-ink">{top}</span>
    <span title={typeof below === "string" ? below : undefined} className="block truncate text-helper font-normal text-ink-meta">{below}</span>
  </>
);

/** One line for each transporter, with the brokerage earned, received and still due. */
export function LedgerPage() {
  const { transporters, trips, payments } = useTransport();
  const rows = transporters.map((one) => ({ id: one.id, name: one.name, city: one.city, vehicles: one.vehicles.map(({ number }) => formatVehicle(number)), ...account(one, trips, payments) }));
  type Row = (typeof rows)[number];
  const amount = (label: string, key: "opening" | "earned" | "received"): Column<Row> => ({ label, cell: (row) => rupees(row[key]), value: (row) => row[key], right: true, compare: (a, b) => a[key] - b[key] });

  return (
    <DataTable
      noun={["transporter", "transporters"]}
      icon="building"
      rows={rows}
      columns={[
        { label: "Transporter", cell: ({ id, name }) => <Link href={`/transport/ledger/${id}`} className="text-primary-deep hover:underline">{name}</Link>, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
        { label: "Vehicle no.", cell: ({ vehicles }) => <span title={vehicles.join(", ")}>{vehicles[0] ?? "–"}{vehicles.length > 1 && <span className="text-ink-meta"> +{vehicles.length - 1}</span>}</span>, value: ({ vehicles }) => vehicles.join(", ") },
        { label: "City", cell: ({ city }) => city, value: ({ city }) => city },
        { label: "Trips", cell: (row) => row.trips, value: (row) => row.trips, right: true, compare: (a, b) => a.trips - b.trips },
        amount("Opening balance", "opening"),
        amount("Brokerage", "earned"),
        amount("Received", "received"),
        { label: "To receive", cell: ({ due }) => <Due amount={due} />, value: ({ due }) => due, right: true, compare: (a, b) => a.due - b.due },
      ]}
      name={({ name }) => name}
      emptyHint="Add a transporter to start its ledger."
      search={{ hint: "Search name, city or vehicle", text: ({ name, city, vehicles }) => [name, city, ...vehicles, ...vehicles.map((number) => number.replaceAll(" ", ""))].join(" ") }}
      filter={{ label: "All balances", options: [["due", "To receive"], ["settled", "Settled"]], match: ({ due }, choice) => due > 0 === (choice === "due") }}
      exportName="brokerage-ledger"
      view="/transport/ledger"
    />
  );
}
