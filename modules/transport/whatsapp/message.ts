import { formatDate, rupees } from "../../../lib/format.ts";
import { fill, isDue, isRecent, OTHER, REMINDER, type Letter, type Outgoing, type Rules, type Template } from "../../whatsapp/template.ts";
import { partyIds, partyNames, routeOf, tripMoney, tripRef, type Payment, type Trip } from "../ledger/ledger.ts";
import type { Lists } from "../lists.ts";
import { formatVehicle } from "../transporters/transporter.ts";

const BLANKS = ["name", "booking", "date", "party", "transporter", "vehicle", "driver", "driver phone", "material", "weight", "pickup", "drop", "route", "left on", "delivered on", "brokerage", "paid", "received", "pending"] as const;
/** The brokerage is between the office and the transporter. */
const MONEY: string[] = ["brokerage", "paid", "received", "pending"];
const mayKnowMoney = (recipient: string) => recipient === "transporter" || recipient === OTHER;

/** What Transport can send, to whom and when. */
export const RULES: Rules = {
  events: {
    added: "When a booking is added",
    booked: "When a lorry is booked or changed",
    started: "When the lorry leaves",
    delivered: "When the goods are delivered",
    received: "When brokerage is received on a booking",
    pending: "While brokerage is pending",
    manual: "Only when someone sends it",
  },
  recipients: { party: "Party", transporter: "Transporter", driver: "Driver", other: "Another number" },
  blanks: (_, recipient) => BLANKS.filter((blank) => mayKnowMoney(recipient) || !MONEY.includes(blank)),
  refuse: (event, recipient) => ((event === "received" || event === REMINDER) && !mayKnowMoney(recipient) ? "Messages about brokerage go to the transporter or another number." : ""),
  after: "delivery",
  left: "brokerage",
};

const day = (date: string) => (date ? formatDate(date, { day: "numeric", month: "short", year: "numeric" }) : "");
const unique = (values: string[]) => [...new Set(values.filter(Boolean))].join(", ");

/** The messages a template makes for one booking: one for each party, or one for anyone else. A party sees only its own loads. */
export function letters(template: Omit<Template, "active">, trip: Trip, lists: Pick<Lists, "parties" | "transporters" | "payments">, payment?: Payment): Letter[] {
  const { parties, transporters, payments } = lists;
  const transporter = transporters.find(({ id }) => id === trip.transporterId);
  const paid = payment ?? payments.findLast((one) => one.trip === trip.id && !one.reverses && !payments.some(({ reverses }) => reverses === one.id));
  const { brokerage, received, pending } = tripMoney(trip, payments);

  function write(name: string, to: string, phone: string, loads = trip.loads): Letter {
    const tonnes = Math.round(loads.reduce((sum, load) => sum + load.tonnes, 0) * 1000) / 1000;
    const place = (town: string, address: string) => [address, town].filter(Boolean).join(", ");
    const values: Record<(typeof BLANKS)[number], string> = {
      name,
      booking: tripRef(trip.id),
      date: day(trip.date),
      party: partyNames({ loads }, parties),
      transporter: transporter?.name ?? "",
      vehicle: formatVehicle(trip.vehicle),
      driver: trip.driver,
      "driver phone": trip.driverPhone,
      material: unique(loads.map(({ material }) => material)),
      weight: tonnes ? `${tonnes} tonnes` : "",
      pickup: unique(loads.map(({ from, loadAt }) => place(from, loadAt))),
      drop: unique(loads.map(({ to, unloadAt }) => place(to, unloadAt))),
      route: routeOf({ loads }),
      "left on": day(trip.started),
      "delivered on": day(trip.delivered),
      brokerage: transporter ? rupees(brokerage) : "",
      paid: paid ? rupees(paid.amount) : "",
      received: rupees(received),
      pending: rupees(pending),
    };
    return { templateId: template.id, title: template.name, name: to, phone, text: fill(template.message, values), about: tripRef(trip.id), tripId: trip.id };
  }

  if (template.recipient === "other") return [write("", "Another number", template.phone)];
  if (template.recipient === "party")
    return partyIds(trip).flatMap((id) => parties.filter((party) => party.id === id)).map((party) => write(party.contact || party.name, party.name, party.phone, trip.loads.filter(({ partyId }) => partyId === party.id)));
  if (!transporter) return [];
  return [template.recipient === "driver" ? write(trip.driver || "Driver", trip.driver || "Driver", trip.driverPhone) : write(transporter.contact || transporter.name, transporter.name, transporter.phone)];
}

type Happened = { event: string; trip: Trip; payment?: Payment };
/** What a change did that can send a message. Undoing a step or a payment sends nothing. */
export function happened(before: Pick<Lists, "trips" | "payments">, after: Pick<Lists, "trips" | "payments">, now: string): Happened[] {
  const recent = (date: string) => isRecent(date, now);
  const old = new Map(before.trips.map((trip) => [trip.id, trip]));
  const found: Happened[] = [];
  for (const trip of after.trips) {
    const was = old.get(trip.id);
    if (!was && !recent(trip.date)) continue;
    if (!was) found.push({ event: "added", trip });
    if (trip.transporterId && trip.status !== "Completed" && (was?.vehicle !== trip.vehicle || was.driver !== trip.driver || was.driverPhone !== trip.driverPhone)) found.push({ event: "booked", trip });
    if (was?.status === "Pending" && trip.status === "In transit" && recent(trip.started)) found.push({ event: "started", trip });
    if (was?.status === "In transit" && trip.status === "Completed" && recent(trip.delivered)) found.push({ event: "delivered", trip });
  }
  const paid = new Set(before.payments.map(({ id }) => id));
  for (const payment of after.payments) {
    const trip = !paid.has(payment.id) && !payment.reverses && recent(payment.date) && after.trips.find(({ id }) => id === payment.trip);
    if (trip) found.push({ event: "received", trip, payment });
  }
  return found;
}

/** The messages that are on for what a change did. Undoing a step and doing it again gives the same words, so only payments, which can truly be alike, may repeat. */
export const outgoing = (before: Lists, after: Lists, now: string): Outgoing[] =>
  happened(before, after, now).flatMap(({ event, trip, payment }) => after.templates.filter((one) => one.active && one.event === event).flatMap((one) => letters(one, trip, after, payment).map((letter) => ({ ...letter, again: event === "received" }))));

/** Reminders due now, counted from the delivery. */
export function reminders(lists: Lists, now: string, time: string): Letter[] {
  const open = lists.trips.filter((trip) => trip.delivered && !trip.dispute && tripMoney(trip, lists.payments).pending > 0);
  return lists.templates.filter((one) => one.active && one.event === REMINDER).flatMap((one) => open.filter(({ delivered }) => isDue(delivered, one, now, time)).flatMap((trip) => letters(one, trip, lists)));
}
