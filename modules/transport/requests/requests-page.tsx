"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Badge, DataTable } from "@/components/ui/data-table";
import { ConfirmDialog, ViewDialog } from "@/components/ui/dialog";
import { Icon, type IconName } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { formatPhone } from "../contact";
import { ContactForm } from "../contact-form";
import { tripRef } from "../ledger/ledger";
import { TwoLines } from "../ledger/ledger-page";
import { useTransport } from "../store";
import { formatVehicle } from "../transporters/transporter";
import { isNew, madeOf, offerRef, requestRef, type LorryOffer, type OrderRequest } from "./request";

// Loaded when first opened, because it brings the map with it
const BookingForm = dynamic(() => import("../bookings/booking-form").then((file) => file.BookingForm));
const LINK = "text-primary-deep hover:underline";

/** One row of the list. Orders and offers are numbered apart, so an offer's id is negative here. */
type Row = { id: number; ref: string; path: string; type: "Order" | "Lorry offer"; status: "New" | "Booked" | "Transporter" | "Closed"; top: string; below: string; facts: [string, ReactNode][] } & ({ order: OrderRequest; offer?: undefined } | { offer: LorryOffer; order?: undefined });
const sentOf = (row: Row) => row.order ?? row.offer!;

function fromOrder(order: OrderRequest): Row {
  const load = `${order.material}, ${order.tonnes} t`;
  return {
    id: order.id, ref: requestRef(order.id), path: `/requests/${order.id}`, type: "Order", order,
    status: order.trip ? "Booked" : order.closed ? "Closed" : "New",
    top: `${order.from} to ${order.to}`,
    below: load,
    facts: [["Pickup", order.from], ["Drop", order.to], ["Material", order.material], ["Weight", `${order.tonnes} t, ${order.tyres}-tyre lorry`]],
  };
}
function fromOffer(offer: LorryOffer): Row {
  const numbers = offer.numbers.split(",").map(formatVehicle).join(", ");
  return {
    id: -offer.id, ref: offerRef(offer.id), path: `/offers/${offer.id}`, type: "Lorry offer", offer,
    status: offer.transporterId ? "Transporter" : offer.closed ? "Closed" : "New",
    top: `${offer.lorries} ${offer.lorries === 1 ? "lorry" : "lorries"} in ${offer.town}`,
    below: numbers,
    facts: [["Total lorries", offer.lorries], ["Stands in", offer.town], ["Lorry numbers", numbers]],
  };
}

const timeOf = (row: Row) => new Date(sentOf(row).at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const dayOf = (row: Row) => new Date(sentOf(row).at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const call = ({ phone }: { phone: string }) => <a href={`tel:+91${phone}`} className="hover:underline">{formatPhone(phone)}</a>;

/** Orders and lorry offers sent from the website, to call back and act on. */
export function RequestsPage() {
  const { requests, offers, transporters, send, load } = useTransport();
  const [open, setOpen] = useState<{ mode: "view" | "make" | "delete"; row: Row } | null>(null);
  const [toast, notify] = useToast();
  const close = () => setOpen(null);
  const row = open?.row;
  // New ones come from outside, so nothing else on this screen would show them
  useEffect(() => {
    const timer = setInterval(() => void load(), 60_000);
    return () => clearInterval(timer);
  }, [load]);

  async function mark({ path, ref }: Row, closed: boolean) {
    try {
      await send("PUT", `${path}/closed`, { closed: closed ? "yes" : "no" });
      notify(`${ref} ${closed ? "closed" : "opened again"}`);
    } catch (error) {
      notify((error as Error).message);
    }
  }
  const button = ({ ref }: Row, label: string, icon: IconName, run: () => void) => (
    <button type="button" onClick={run} aria-label={`${label}, ${ref}`} title={label} className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-band-blue hover:text-primary-deep"><Icon name={icon} className="size-4" /></button>
  );
  /** What the office made from it. */
  const made = ({ order, offer }: Row) =>
    order?.trip ? <Link href={`/transport/transport-bookings/${order.trip}`} className={LINK}>{tripRef(order.trip)}</Link>
    : offer?.transporterId ? <Link href={`/transport/transporters/${offer.transporterId}`} className={LINK}>{transporters.find(({ id }) => id === offer.transporterId)?.name}</Link>
    : null;

  return (
    <>
      <DataTable
        noun={["request", "requests"]}
        icon="globe"
        rows={[...requests.map(fromOrder), ...offers.map(fromOffer)]}
        columns={[
          { label: "Request", cell: (one) => <TwoLines top={one.ref} below={timeOf(one)} />, value: ({ ref }) => ref, compare: (a, b) => sentOf(b).at.localeCompare(sentOf(a).at) },
          { label: "Type", cell: ({ type }) => <Badge tone={type === "Order" ? "info" : "neutral"}>{type}</Badge>, value: ({ type }) => type, compare: (a, b) => b.type.localeCompare(a.type) },
          { label: "Name", cell: (one) => <><span className="block font-medium text-ink">{sentOf(one).name}</span><span className="block text-helper text-ink-meta">{call(sentOf(one))}</span></>, value: (one) => `${sentOf(one).name}, ${sentOf(one).phone}`, compare: (a, b) => sentOf(a).name.localeCompare(sentOf(b).name) },
          { label: "Details", cell: ({ top, below }) => <span title={below} className="block max-w-64"><TwoLines top={top} below={below} /></span>, value: ({ top, below }) => `${top}, ${below}` },
          { label: "Status", cell: (one) => <span className="inline-flex items-center gap-2"><Badge tone={one.status === "New" ? "wait" : one.status === "Closed" ? "neutral" : "ok"}>{one.status}</Badge>{made(one)}</span>, value: ({ status }) => status },
        ]}
        name={({ ref }) => ref}
        emptyHint="Orders and lorry offers sent from the website appear here."
        search={{ hint: "Search name, phone or town", text: (one) => [one.ref, one.type, sentOf(one).name, sentOf(one).phone, one.top, one.below, one.offer?.numbers].join(" ") }}
        filter={{ label: "All requests", options: [["Order", "Orders"], ["Lorry offer", "Lorry offers"], ["New", "New"], ["Booked", "Booked"], ["Transporter", "Transporter"], ["Closed", "Closed"]], match: ({ type, status }, choice) => type === choice || status === choice }}
        date={dayOf}
        exportName="website-requests"
        view={(one) => setOpen({ mode: "view", row: one })}
        onDelete={(one) => setOpen({ mode: "delete", row: one })}
        action={(one) =>
          isNew(sentOf(one)) ? (
            <>
              {one.order ? button(one, "Make booking", "truck", () => setOpen({ mode: "make", row: one })) : button(one, "Add as transporter", "building", () => setOpen({ mode: "make", row: one }))}
              {button(one, "Close", "cancel", () => mark(one, true))}
            </>
          ) : !madeOf(sentOf(one)) && button(one, "Open again", "undo", () => mark(one, false))
        }
      />
      {open?.mode === "view" && row && <ViewDialog title={`${row.type}, ${row.ref}`} onClose={close} facts={[[row.order ? "Customer" : "Owner", sentOf(row).name], ["Phone", call(sentOf(row))], ...row.facts, ["Sent on", timeOf(row)], ["Status", <span key="status">{row.status} {made(row)}</span>]]} />}
      {open?.mode === "make" && row?.order && <BookingForm request={row.order} onSaved={notify} onClose={close} />}
      {open?.mode === "make" && row?.offer && (
        <ContactForm
          side="transporter"
          start={{ name: row.offer.name, contact: row.offer.name, phone: row.offer.phone, city: row.offer.town }}
          onSubmit={async (values) => {
            const { id, errors } = await send("POST", "/transporters", { ...values, offerId: String(row.offer.id) });
            if (id) notify(`${values.name.trim()} added. Open it to add the vehicles.`);
            return errors;
          }}
          onClose={close}
        />
      )}
      {open?.mode === "delete" && row && (
        <ConfirmDialog
          title="Delete this request?"
          message={`${row.ref} from ${sentOf(row).name} will be removed for good.`}
          confirm={{
            label: "Delete",
            danger: true,
            run: async () => {
              await send("DELETE", row.path);
              notify(`${row.ref} deleted`);
            },
          }}
          onClose={close}
        />
      )}
      {toast}
    </>
  );
}
