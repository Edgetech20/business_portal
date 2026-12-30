"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button, secondaryClass } from "@/components/ui/button";
import { ConfirmDialog, Facts, FormDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { DataTable } from "@/components/ui/data-table";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { BookingBrokerage } from "../brokerage/booking-brokerage";
import { stateOf } from "../brokerage/brokerage";
import { BrokerageBadge } from "../brokerage/brokerage-badge";
import { formatPhone } from "../contact";
import { NotFound } from "../contacts";
import { partyIds, routeOf, today, tripMoney, tripRef } from "../ledger/ledger";
import { PartyNames, shortDate } from "../ledger/ledger-page";
import { TripBadge } from "../ledger/trip-badge";
import { useTransport } from "../store";
import { formatVehicle } from "../transporters/transporter";
import { activity, nextStep, stepBack, TABS, whyNotStart, type Tab } from "./booking";
import { SendMessage } from "../whatsapp/send-message";
import { DeleteBooking } from "./delete-booking";
import { Documents } from "./documents";

// Loaded when first opened, because it brings the map with it
const BookingForm = dynamic(() => import("./booking-form").then((file) => file.BookingForm));
const LINK = "text-primary-deep hover:underline";

/** One order and the lorry booked for it, from booking to delivery. */
export function BookingPage({ id, tab }: { id: number; tab: Tab }) {
  const { parties, transporters, trips, payments, documents, send } = useTransport();
  const [open, setOpen] = useState<"edit" | "delete" | "step" | "back" | null>(null);
  const [toast, notify] = useToast();
  const router = useRouter();
  const close = () => setOpen(null);
  const found = trips.find((one) => one.id === id);
  if (!found) return <NotFound side="booking" />;

  const trip = tripMoney(found, payments);
  const transporter = transporters.find((one) => one.id === trip.transporterId);
  const vehicle = transporter?.vehicles.find(({ number }) => number === trip.vehicle);
  const partyName = (one: number) => parties.find((party) => party.id === one)?.name ?? "";
  const partyLink = (one: number) => <Link href={`/transport/parties/${one}`} className={LINK}>{partyName(one)}</Link>;
  const ref = tripRef(id);
  const step = nextStep(trip);
  const blocked = trip.status === "Pending" && whyNotStart(trip, trips);

  const shared = trip.loads.length > 1;
  const materials = [...new Set(trip.loads.map(({ material }) => material).filter(Boolean))].join(", ");
  const loads = shared && (
    <DataTable
      title="Loads on this lorry"
      noun={["load", "loads"]}
      icon="truck"
      rows={trip.loads.map((load, i) => ({ ...load, id: i + 1 }))}
      columns={[
        { label: "Load", cell: ({ id: number }) => number, value: ({ id: number }) => number },
        { label: "Party", cell: ({ partyId }) => partyLink(partyId), value: ({ partyId }) => partyName(partyId) },
        { label: "Material", cell: ({ material }) => material || "–", value: ({ material }) => material },
        { label: "Pickup", cell: ({ from }) => from, value: ({ from }) => from },
        { label: "Drop", cell: ({ to }) => to, value: ({ to }) => to },
        { label: "Weight", cell: ({ tonnes }) => (tonnes ? `${tonnes} t` : "–"), value: ({ tonnes }) => tonnes, right: true },
      ]}
      name={({ id: number }) => `Load ${number}`}
      emptyHint=""
    />
  );
  const transporterLink = transporter && <Link href={`/transport/transporters/${transporter.id}`} className={LINK}>{transporter.name}</Link>;

  const panels: Record<Tab, () => ReactNode> = {
    overview: () => (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
        <Card title="Booking summary">
          <Facts
            className="grid-cols-2 md:grid-cols-3"
            facts={[
              [partyIds(trip).length > 1 ? "Parties" : "Party", <PartyNames key="party" trip={trip} href="/transport/parties" />],
              ["Booking date", shortDate(trip.date)],
              ["Route", routeOf(trip)],
              ["Material", materials],
              [shared ? "Total weight" : "Weight", trip.tonnes ? `${trip.tonnes} tonnes` : ""],
              ["Transporter", transporterLink],
              ["Vehicle", formatVehicle(trip.vehicle)],
              ["Brokerage", transporter && rupees(trip.brokerage)],
              ["Brokerage status", transporter && <BrokerageBadge status={stateOf(trip)} />],
            ]}
          />
        </Card>
        {loads}
        </div>
        <Card title="Trip status">
          <Timeline
            items={[
              { title: "Order taken", detail: shortDate(trip.date), done: true },
              { title: "Lorry booked", detail: transporter ? formatVehicle(trip.vehicle) : "Not booked yet", done: Boolean(transporter) },
              { title: "Lorry left", detail: trip.started ? shortDate(trip.started) : "Not yet", done: Boolean(trip.started) },
              { title: "Delivered", detail: trip.delivered ? shortDate(trip.delivered) : "Not yet", done: Boolean(trip.delivered) },
            ]}
          />
          {trip.status !== "Pending" && <button type="button" onClick={() => setOpen("back")} className={`${secondaryClass} mt-5 w-full`}><Icon name="undo" className="size-4" />Undo last step</button>}
        </Card>
      </div>
    ),
    vehicle: () =>
      transporter ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Vehicle">
            <Facts facts={[["Vehicle number", formatVehicle(trip.vehicle)], ["Type", vehicle?.type], ["Tyres", vehicle?.tyres], ["Capacity", vehicle && `${vehicle.tonnes} tonnes`], ["Transporter", transporterLink], ["Transporter phone", formatPhone(transporter.phone)]]} />
          </Card>
          <Card title="Driver">
            <Facts facts={[["Driver name", trip.driver], ["Phone", formatPhone(trip.driverPhone)], ["Licence number", vehicle?.driver === trip.driver && vehicle.licence]]} />
          </Card>
        </div>
      ) : (
        <NoLorry onBook={() => setOpen("edit")} />
      ),
    route: () => (
      <div className="space-y-4">
        {trip.loads.map((load, i) => (
          <Card key={i} title={shared ? `Load ${i + 1}` : "Route"}>
            <Facts
              className="grid-cols-2 lg:grid-cols-4"
              facts={[
                ["Pickup", load.from],
                ["Pickup address", load.loadAt],
                ["Drop", load.to],
                ["Drop address", load.unloadAt],
                ["Party", partyLink(load.partyId)],
                ["Material", load.material],
                ["Weight", load.tonnes ? `${load.tonnes} tonnes` : ""],
              ]}
            />
          </Card>
        ))}
      </div>
    ),
    brokerage: () => (transporter ? <BookingBrokerage trip={trip} notify={notify} /> : <NoLorry onBook={() => setOpen("edit")} />),
    documents: () => <Documents trip={id} notify={notify} />,
    activity: () => (
      <Card title="Activity">
        <Timeline items={activity(trip, payments, documents).map(({ date, title, detail }) => ({ title, detail: `${shortDate(date)}, ${detail}`, done: true }))} />
      </Card>
    ),
  };

  return (
    <>
      <Breadcrumb parent="Transport Bookings" href="/transport/transport-bookings" current={ref} />
      <div className="mb-2 flex flex-wrap items-center gap-2.5">
        <h2 className="text-section">{ref}</h2>
        <TripBadge status={trip.status} />
        <div className="ml-auto flex flex-wrap gap-2.5">
          <button type="button" onClick={() => setOpen("delete")} className={`${secondaryClass} text-danger!`}><Icon name="delete" className="size-4" />Delete</button>
          <button type="button" onClick={() => setOpen("edit")} className={secondaryClass}><Icon name="edit" className="size-4" />Edit</button>
          <SendMessage trip={found} notify={notify} />
          {step && <Button onClick={() => setOpen("step")}>{step.action}</Button>}
        </div>
      </div>
      <Tabs label="Booking sections" tabs={TABS} current={tab} href={(key) => `/transport/transport-bookings/${id}?tab=${key}`} />
      {panels[tab]()}

      {open === "edit" && <BookingForm trip={found} onSaved={notify} onClose={close} />}
      {open === "delete" && <DeleteBooking trip={found} onDone={() => router.push("/transport/transport-bookings")} onClose={close} />}
      {open === "step" && blocked && <ConfirmDialog title="This trip cannot start yet" message={blocked} onClose={close} />}
      {open === "step" && !blocked && step && (
        <FormDialog
          title={`${step.action}, ${ref}`}
          submitLabel={step.action}
          onSubmit={async (values) => {
            const { id: saved, errors } = await send("POST", `/trips/${id}/step`, values);
            if (saved) notify(`${ref} is ${step.status.toLowerCase()}`);
            return errors;
          }}
          onClose={close}
        >
          {(field) => <Field {...field("date")} label={step.label} type="date" defaultValue={today()} min={trip[step.after]} max={today()} autoFocus />}
        </FormDialog>
      )}
      {open === "back" && (
        <ConfirmDialog
          title="Undo the last step?"
          message={`${ref} will go back to ${stepBack(found).status.toLowerCase()}. Use this when a step was marked by mistake.`}
          confirm={{
            label: "Undo last step",
            run: async () => {
              await send("POST", `/trips/${id}/undo`);
              notify(`${ref} is ${stepBack(found).status.toLowerCase()}`);
            },
          }}
          onClose={close}
        />
      )}
      {toast}
    </>
  );
}

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="min-w-0 rounded-media bg-canvas p-5 shadow-card">
    <h3 className="mb-4 text-section">{title}</h3>
    {children}
  </section>
);

function NoLorry({ onBook }: { onBook: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-media bg-canvas px-6 py-12 text-center shadow-card">
      <span className="flex size-12 items-center justify-center rounded-media bg-band-blue text-primary"><Icon name="truck" className="size-5" /></span>
      <p className="mt-4 text-section">No lorry booked yet</p>
      <p className="mt-1 text-cell text-ink-meta">Enter the vehicle number and brokerage.</p>
      <Button onClick={onBook} className="mt-4">Book lorry</Button>
    </div>
  );
}

/** Steps joined by a line. The dot is filled once a step is done. */
function Timeline({ items }: { items: { title: string; detail: string; done: boolean }[] }) {
  return (
    <ol>
      {items.map(({ title, detail, done }, i) => (
        <li key={i} className="relative pb-5 pl-6 last:pb-0 not-last:before:absolute not-last:before:top-3 not-last:before:bottom-0 not-last:before:left-[5px] not-last:before:w-px not-last:before:bg-field">
          <span className={`absolute top-1 left-0 size-[11px] rounded-full border-2 ${done ? "border-primary bg-primary" : "border-field bg-canvas"}`} />
          <p className={`text-body font-medium ${done ? "text-ink" : "text-ink-meta"}`}>{title}</p>
          <p className="text-helper text-ink-meta">{detail}</p>
        </li>
      ))}
    </ol>
  );
}
