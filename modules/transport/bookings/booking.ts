import { code, text, type Errors } from "../contact.ts";
import { MODES, paymentRef, routeOf, tripRef, type Payment, type Trip, type TripMoney } from "../ledger/ledger.ts";
import { findLorry, formatVehicle, readDriverPhone, type Transporter } from "../transporters/transporter.ts";

type Form = Record<string, string>;
const inr = new Intl.NumberFormat("en-IN");
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Sections of a booking's page. */
export const TABS = { overview: "Overview", vehicle: "Vehicle", route: "Route", brokerage: "Brokerage", documents: "Documents", activity: "Activity" };
export type Tab = keyof typeof TABS;

/** Reads an amount typed with commas or spaces. NaN when it is not a number, 0 when empty. */
export const readAmount = (typed: string) => Number(typed.replace(/[,\s]/g, ""));

/** Most loads on one lorry. */
export const MAX_LOADS = 6;
/** What the names of a load's fields end in, counting from 0. */
export const ending = (i: number) => (i ? String(i + 1) : "");

/**
 * Checks an order and the lorry booked for it. `current` is the booking being edited, with the brokerage already received on it.
 * The vehicle number decides whose lorry it is.
 * Each load has its own party, goods and route. The first load's fields have plain names, and the others' end in their number, as in partyId2.
 */
export function readBooking(form: Form, current: TripMoney | undefined, transporters: Transporter[], now: string) {
  const errors: Errors = {};
  const received = current?.received ?? 0;
  const number = code(form, "vehicle");
  const kept = Boolean(number) && number === current?.vehicle; // it stays with who it was booked from
  const lorry = findLorry(number, transporters);
  const transporterId = kept ? current!.transporterId : lorry?.transporter.id ?? 0;
  const ends = Array.from({ length: MAX_LOADS }, (_, i) => ending(i)).filter((end) => !end || form[`partyId${end}`] !== undefined);
  const loads = ends.map((end) => ({
    partyId: Number(form[`partyId${end}`]) || 0,
    material: text(form, `material${end}`),
    tonnes: Number(text(form, `tonnes${end}`)),
    from: text(form, `from${end}`),
    to: text(form, `to${end}`),
    loadAt: text(form, `loadAt${end}`),
    unloadAt: text(form, `unloadAt${end}`),
  }));
  const brokerage = form.brokerage?.trim() ? readAmount(form.brokerage) : NaN;
  const booking = {
    date: form.date ?? "",
    loads,
    transporterId,
    vehicle: transporterId ? number : "",
    driver: transporterId ? text(form, "driver") : "",
    driverPhone: transporterId ? readDriverPhone(form, errors) : "",
    brokerage: transporterId ? brokerage : 0,
  };

  loads.forEach((load, i) => {
    if (!load.partyId) errors[`partyId${ends[i]}`] = "Choose the party.";
    if (!(load.tonnes >= 0 && load.tonnes <= 100)) errors[`tonnes${ends[i]}`] = "Enter the weight in tonnes, up to 100.";
    if (!load.from) errors[`from${ends[i]}`] = "Enter where the goods are picked up.";
    if (!load.to) errors[`to${ends[i]}`] = "Enter where the goods are dropped.";
  });
  if (!DATE.test(booking.date)) errors.date = "Enter the date.";
  else if (booking.date > now) errors.date = "The date cannot be in the future.";
  else if (current?.started && booking.date > current.started) errors.date = "The lorry left before this date.";

  if (number && !transporterId) errors.vehicle = "No transporter has this vehicle. Add it under Transporters first.";
  else if (current && received > 0 && transporterId !== current.transporterId) errors.vehicle = "Brokerage is already received for this booking, so the lorry must be from the same transporter.";
  else if (!number && current && current.status !== "Pending") errors.vehicle = "The lorry has already left.";
  else if (number) {
    if (!kept && !(lorry!.vehicle.active && lorry!.transporter.active)) errors.vehicle = `This vehicle or ${lorry!.transporter.name} is marked inactive.`;
    if (!Number.isInteger(brokerage) || brokerage < 0) errors.brokerage = "Enter a whole amount in rupees.";
    else if (brokerage < received) errors.brokerage = `₹${inr.format(received)} is already received.`;
  }
  return { booking, errors };
}

type Step = { status: Trip["status"]; key: "started" | "delivered"; action: string; label: string; after: "date" | "started" };
const STEPS: Partial<Record<Trip["status"], Step>> = {
  Pending: { status: "In transit", key: "started", action: "Start trip", label: "Date the lorry left", after: "date" },
  "In transit": { status: "Completed", key: "delivered", action: "Mark delivered", label: "Date delivered", after: "started" },
};
/** What happens next to a booking, or nothing once it is delivered. */
export const nextStep = (trip: Trip) => STEPS[trip.status];

/** Why the lorry cannot leave yet, or nothing if it can. */
export function whyNotStart(trip: Trip, trips: Trip[]) {
  if (!trip.transporterId) return "No lorry is booked yet. Edit the booking and enter the vehicle number first.";
  const other = trips.find(({ id, vehicle, status }) => id !== trip.id && status === "In transit" && vehicle === trip.vehicle);
  return other ? `${formatVehicle(trip.vehicle)} is still on the road for ${tripRef(other.id)}. Mark that one delivered first.` : "";
}

export function readStep(date: string, trip: Trip, step: Step, now: string): Errors {
  if (!DATE.test(date)) return { date: "Enter the date." };
  if (date > now) return { date: "The date cannot be in the future." };
  if (date < trip[step.after]) return { date: step.after === "date" ? "This is before the booking date." : "This is before the lorry left." };
  return {};
}

/** Takes back the last step, for one marked by mistake. */
export const stepBack = (trip: Trip): Trip => (trip.status === "Completed" ? { ...trip, status: "In transit", delivered: "" } : { ...trip, status: "Pending", started: "" });

export const DOCUMENT_TYPES = ["Lorry receipt (LR)", "Invoice", "E-way bill", "Weighment slip", "Proof of delivery", "Other"];
export type TripDocument = { id: number; trip: number; type: string; number: string; date: string; /** Its name. Empty when there is none. */ file: string };

/** Only types a browser shows without running anything inside them. */
export const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_FILE = 10 * 1024 * 1024;
export function readDocument(form: Form, file: File | undefined, now: string) {
  const errors: Errors = {};
  const document = { type: DOCUMENT_TYPES.includes(form.type) ? form.type : "Other", number: text(form, "number"), date: now, file: file?.size ? file.name.slice(-200) : "" };
  if (file?.size && !FILE_TYPES.includes(file.type)) errors.file = "Choose a PDF, JPG or PNG file.";
  else if (file && file.size > MAX_FILE) errors.file = "Choose a file smaller than 10 MB.";
  if (!document.number && !document.file) errors.number = "Enter the number or choose a file.";
  return { document, errors };
}

export type Activity = { date: string; title: string; detail: string };

/** Everything that happened on a booking, newest first. */
export function activity(trip: Trip, payments: Payment[], documents: TripDocument[]): Activity[] {
  const events: Activity[] = [
    { date: trip.date, title: "Order taken", detail: routeOf(trip) },
    ...(trip.started ? [{ date: trip.started, title: "Lorry left", detail: formatVehicle(trip.vehicle) }] : []),
    ...payments
      .filter((one) => one.trip === trip.id)
      .map(({ id, date, amount, mode, reverses }) => ({
        date,
        title: reverses ? "Payment reversed" : "Brokerage received",
        detail: reverses ? `${paymentRef(id)} cancels ${paymentRef(reverses)}` : `${paymentRef(id)}, ₹${inr.format(amount)}${MODES.includes(mode) ? `, ${mode}` : ""}`,
      })),
    ...documents.filter((one) => one.trip === trip.id).map(({ date, type, number }) => ({ date, title: "Document added", detail: [type, number].filter(Boolean).join(", ") })),
    ...(trip.delivered ? [{ date: trip.delivered, title: "Delivered", detail: [...new Set(trip.loads.map(({ to }) => to))].join(", ") }] : []),
  ];
  return events.toSorted((a, b) => a.date.localeCompare(b.date)).toReversed();
}
