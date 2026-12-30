import { formatDate, rupees } from "../../../lib/format.ts";
import { MAX_MESSAGE } from "../../whatsapp/status.ts";
import { readPhone, text, type Errors } from "../contact.ts";
import { partyIds, partyNames, routeOf, tripMoney, tripRef, type Payment, type Trip } from "../ledger/ledger.ts";
import type { Lists } from "../lists.ts";
import { formatVehicle } from "../transporters/transporter.ts";

/** What sends a message. */
export const EVENTS = {
  added: "When a booking is added",
  booked: "When a lorry is booked or changed",
  started: "When the lorry leaves",
  delivered: "When the goods are delivered",
  received: "When brokerage is received on a booking",
  pending: "While brokerage is pending",
  manual: "Only when someone sends it",
};
export type Event = keyof typeof EVENTS;
export const RECIPIENTS = { party: "Party", transporter: "Transporter", driver: "Driver", other: "Another number" };
export type Recipient = keyof typeof RECIPIENTS;

/** A message to send, to whom and when. `days` and `time` are for a reminder, and `phone` for another number. */
export type Template = { id: number; name: string; event: Event; recipient: Recipient; phone: string; days: number; time: string; message: string; active: boolean };

/** Details that fill themselves in, written as {booking}. */
export const BLANKS = ["name", "booking", "date", "party", "transporter", "vehicle", "driver", "driver phone", "material", "weight", "pickup", "drop", "route", "left on", "delivered on", "brokerage", "paid", "received", "pending"] as const;
type Blank = (typeof BLANKS)[number];
/** The brokerage is between the office and the transporter. */
const MONEY: string[] = ["brokerage", "paid", "received", "pending"];
const mayKnowMoney = (recipient: Recipient) => recipient === "transporter" || recipient === "other";
export const blanksFor = (recipient: Recipient) => BLANKS.filter((blank) => mayKnowMoney(recipient) || !MONEY.includes(blank));

/** When it goes, in words. */
export const whenOf = ({ event, days, time }: Pick<Template, "event" | "days" | "time">) => (event === "pending" ? `${days} ${days === 1 ? "day" : "days"} after delivery at ${time}, if brokerage is pending` : EVENTS[event]);

export function readTemplate(form: Record<string, string>, others: Template[]) {
  const errors: Errors = {};
  const reminder = form.event === "pending";
  const template: Omit<Template, "id"> = {
    name: text(form, "name"),
    event: form.event as Event,
    recipient: form.recipient as Recipient,
    phone: form.recipient === "other" ? readPhone(form, errors) : "",
    days: reminder ? Number(form.days?.trim() || NaN) : 0,
    time: reminder ? form.time ?? "" : "",
    message: (form.message ?? "").replace(/\r\n/g, "\n").trim(),
    active: form.active !== "no",
  };
  const { name, event, recipient, days, time, message } = template;
  if (!name) errors.name = "Enter a name.";
  else if (others.some((one) => one.name.toLowerCase() === name.toLowerCase())) errors.name = "Another message has this name.";
  if (!Object.hasOwn(EVENTS, event ?? "")) errors.event = "Choose when to send it.";
  if (!Object.hasOwn(RECIPIENTS, recipient ?? "")) errors.recipient = "Choose who gets it.";
  else if ((event === "received" || reminder) && !mayKnowMoney(recipient)) errors.recipient = "Messages about brokerage go to the transporter or another number.";
  if (reminder && !(Number.isInteger(days) && days >= 0 && days <= 365)) errors.days = "Enter the days, from 0 to 365.";
  if (reminder && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = "Enter the time.";
  const used = [...message.matchAll(/\{([^{}]*)\}/g)].map(([, blank]) => blank);
  const wrong = used.find((blank) => !BLANKS.includes(blank as Blank));
  const secret = !errors.recipient && used.find((blank) => !blanksFor(recipient).includes(blank as Blank));
  if (!message) errors.message = "Write the message.";
  else if (message.length > MAX_MESSAGE) errors.message = `Write up to ${MAX_MESSAGE} letters.`;
  else if (wrong !== undefined) errors.message = `{${wrong}} is not a detail that can be filled in.`;
  else if (secret) errors.message = `{${secret}} is brokerage, which a ${recipient} should not see.`;
  return { template, errors };
}

const day = (date: string) => (date ? formatDate(date, { day: "numeric", month: "short", year: "numeric" }) : "");
const unique = (values: string[]) => [...new Set(values.filter(Boolean))].join(", ");

/** A message ready to send. */
export type Letter = { templateId: number; tripId: number; title: string; name: string; phone: string; text: string };

/** The messages a template makes for one booking: one for each party, or one for anyone else. A party sees only its own loads. */
export function letters(template: Omit<Template, "active">, trip: Trip, lists: Pick<Lists, "parties" | "transporters" | "payments">, payment?: Payment): Letter[] {
  const { parties, transporters, payments } = lists;
  const transporter = transporters.find(({ id }) => id === trip.transporterId);
  const paid = payment ?? payments.findLast((one) => one.trip === trip.id && !one.reverses && !payments.some(({ reverses }) => reverses === one.id));
  const { brokerage, received, pending } = tripMoney(trip, payments);

  function write(name: string, to: string, phone: string, loads = trip.loads): Letter {
    const tonnes = Math.round(loads.reduce((sum, load) => sum + load.tonnes, 0) * 1000) / 1000;
    const place = (town: string, address: string) => [address, town].filter(Boolean).join(", ");
    const values: Record<Blank, string> = {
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
    // In one pass, so a name with { } in it is not filled in again
    const filled = template.message.replace(/\{([^{}]*)\}/g, (all, blank) => (Object.hasOwn(values, blank) ? values[blank as Blank] || "–" : all));
    return { templateId: template.id, tripId: trip.id, title: template.name, name: to, phone, text: filled };
  }

  if (template.recipient === "other") return [write("", "Another number", template.phone)];
  if (template.recipient === "party")
    return partyIds(trip).flatMap((id) => parties.filter((party) => party.id === id)).map((party) => write(party.contact || party.name, party.name, party.phone, trip.loads.filter(({ partyId }) => partyId === party.id)));
  if (!transporter) return [];
  return [template.recipient === "driver" ? write(trip.driver || "Driver", trip.driver || "Driver", trip.driverPhone) : write(transporter.contact || transporter.name, transporter.name, transporter.phone)];
}

/** Old records typed in late should not message anyone. */
const RECENT_DAYS = 3;
export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);

type Happened = { event: Event; trip: Trip; payment?: Payment };
/** What a change did that can send a message. Undoing a step or a payment sends nothing. */
export function happened(before: Pick<Lists, "trips" | "payments">, after: Pick<Lists, "trips" | "payments">, now: string): Happened[] {
  const recent = (date: string) => date >= addDays(now, -RECENT_DAYS);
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

/** The messages that are on for what a change did. */
export const outgoing = (before: Lists, after: Lists, now: string) =>
  happened(before, after, now).flatMap(({ event, trip, payment }) => after.templates.filter((one) => one.active && one.event === event).flatMap((one) => letters(one, trip, after, payment).map((letter) => ({ ...letter, event }))));

/**
 * Reminders due now. `time` is HH:MM. The caller leaves out those already sent.
 * One that is more than a few days late is dropped, so turning a reminder on does not write to everyone with an old balance.
 */
export function reminders(lists: Lists, now: string, time: string) {
  return lists.templates
    .filter((one) => one.active && one.event === "pending")
    .flatMap((template) =>
      lists.trips
        .filter((trip) => {
          if (!trip.delivered || trip.dispute || tripMoney(trip, lists.payments).pending <= 0) return false;
          const due = addDays(trip.delivered, template.days);
          return due >= addDays(now, -RECENT_DAYS) && (due < now || (due === now && time >= template.time));
        })
        .flatMap((trip) => letters(template, trip, lists)),
    );
}

export type Status = "Waiting" | "Sending" | "Sent" | "Failed" | "Opened";
/** A message in the list of sent ones. `at` is an ISO time. */
export type SentMessage = Letter & { id: number; at: string; status: Status; problem: string };
