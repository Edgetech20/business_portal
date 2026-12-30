import type { Errors, Party } from "../contact.ts";
import type { Transporter } from "../transporters/transporter.ts";

/** One consignment on a lorry: one company's goods, from one place to another. The freight is between the company and the transporter, so it is not kept. */
export type Load = {
  partyId: number;
  material: string;
  /** 0 when not known. */
  tonnes: number;
  from: string;
  to: string;
  /** Addresses. Empty when not known. */
  loadAt: string;
  unloadAt: string;
};

/** One lorry carrying one load or more. */
export type Trip = {
  id: number;
  date: string;
  /** Each has its own route. Two can be for the same company, such as different materials. */
  loads: Load[];
  /** 0 until a lorry is booked. The vehicle, driver and brokerage are empty until then too. */
  transporterId: number;
  vehicle: string;
  /** As booked. Empty when not known. */
  driver: string;
  driverPhone: string;
  /** What the transporter pays Joy Guru for this trip, once for the lorry. */
  brokerage: number;
  status: "Completed" | "In transit" | "Pending";
  /** Dates the lorry left and the goods were delivered. Empty until then. */
  started: string;
  delivered: string;
  /** Why the brokerage is disputed. Left out when it is not. */
  dispute?: string;
};

/** Brokerage received from a transporter. A wrong entry is reversed by an equal negative one, never removed. */
export type Payment = {
  id: number;
  date: string;
  transporterId: number;
  /** Trip number, or 0 for the opening balance. */
  trip: number;
  amount: number;
  mode: string;
  reference: string;
  /** The entry this one cancels. */
  reverses?: number;
};

export const MODES = ["Cash", "UPI", "Bank transfer", "Cheque"];
export const tripRef = (id: number) => `TB-${id}`;
export const paymentRef = (id: number) => `PY-${String(id).padStart(4, "0")}`;

/** The companies on a trip, each once. */
export const partyIds = ({ loads }: Pick<Trip, "loads">) => [...new Set(loads.map(({ partyId }) => partyId))];
/** The same as text, for searching, sorting and exporting. */
export const partyNames = (trip: Pick<Trip, "loads">, parties: { id: number; name: string }[]) => partyIds(trip).map((partyId) => parties.find(({ id }) => id === partyId)?.name ?? "").join(" and ");
const sum = <Row>(rows: Row[], amount: (row: Row) => number) => rows.reduce((total, row) => total + amount(row), 0);
/** Where the loads go, as text. Loads on the same route are written once. */
export const routeOf = ({ loads }: Pick<Trip, "loads">) => [...new Set(loads.map(({ from, to }) => `${from} to ${to}`))].join(", ");
/** Received from one transporter for a trip, or for the opening balance when `trip` is 0. */
const receivedFor = (payments: Payment[], trip: number, transporterId: number) => sum(payments.filter((one) => one.trip === trip && one.transporterId === transporterId), ({ amount }) => amount);

/** One trip with its brokerage received and pending. */
export function tripMoney(trip: Trip, payments: Payment[]) {
  const received = receivedFor(payments, trip.id, trip.transporterId);
  return { ...trip, tonnes: sum(trip.loads, ({ tonnes }) => tonnes), received, pending: trip.brokerage - received };
}
export type TripMoney = ReturnType<typeof tripMoney>;

type Owing = Pick<Transporter, "id" | "opening">;

/** All the brokerage earned and received from one transporter. */
export function account({ id, opening }: Owing, trips: Trip[], payments: Payment[]) {
  const own = trips.filter(({ transporterId }) => transporterId === id);
  const earned = sum(own, ({ brokerage }) => brokerage);
  const received = sum(payments.filter(({ transporterId }) => transporterId === id), ({ amount }) => amount);
  return { trips: own.length, opening, earned, received, due: opening + earned - received };
}

export type Entry = { id: number; date: string; title: string; /** Empty when it is not for one trip. */ vehicle: string; detail: string; earned: number; received: number; balance: number; trip?: number; payment?: Payment };

/** Every entry for one transporter, oldest first, with the balance after each. */
export function statement({ id: owner, opening }: Owing, trips: Trip[], payments: Payment[]): Entry[] {
  const entries: Omit<Entry, "id" | "balance">[] = [
    ...trips
      .filter(({ transporterId }) => transporterId === owner)
      .toSorted((a, b) => a.id - b.id)
      .map((trip) => ({ date: trip.date, title: tripRef(trip.id), vehicle: trip.vehicle, detail: routeOf(trip), earned: trip.brokerage, received: 0, trip: trip.id })),
    ...payments
      .filter(({ transporterId }) => transporterId === owner)
      .toSorted((a, b) => a.id - b.id)
      .map((payment) => ({
        date: payment.date,
        title: paymentRef(payment.id),
        vehicle: trips.find(({ id }) => id === payment.trip)?.vehicle ?? "",
        detail: payment.reverses
          ? `Reversal of ${paymentRef(payment.reverses)}`
          : [payment.trip ? `For ${tripRef(payment.trip)}` : "For opening balance", payment.mode, payment.reference].filter(Boolean).join(", "),
        earned: 0,
        received: payment.amount,
        payment,
      })),
  ].toSorted((a, b) => a.date.localeCompare(b.date)); // keeps trips before payments on the same day
  let balance = opening;
  return [{ date: "", title: "Opening balance", vehicle: "", detail: "", earned: opening, received: 0 }, ...entries].map((entry, i) => {
    if (i) balance += entry.earned - entry.received;
    return { ...entry, id: i + 1, balance };
  });
}

/** What a payment can be put against: the opening balance and each trip with brokerage left on it. */
export function openItems({ id, opening }: Owing, trips: Trip[], payments: Payment[]) {
  const own = trips.filter(({ transporterId }) => transporterId === id).map((trip) => ({ trip: trip.id, due: tripMoney(trip, payments).pending }));
  return [{ trip: 0, due: opening - receivedFor(payments, 0, id) }, ...own].filter(({ due }) => due > 0);
}

/** Today in India as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const inr = new Intl.NumberFormat("en-IN");
/** `due` is what is left on the trip or opening balance being paid. */
export function readPayment(form: Record<string, string>, due: number, now: string) {
  const errors: Errors = {};
  const payment = {
    date: form.date ?? "",
    amount: Number((form.amount ?? "").replace(/[,\s]/g, "")),
    mode: form.mode ?? "",
    reference: (form.reference ?? "").trim().replace(/\s+/g, " "),
  };
  if (!Number.isInteger(payment.amount) || payment.amount <= 0) errors.amount = "Enter a whole amount in rupees.";
  else if (payment.amount > due) errors.amount = `Only ₹${inr.format(due)} is left here.`;
  if (!MODES.includes(payment.mode)) errors.mode = "Choose how it was paid.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payment.date)) errors.date = "Enter the date.";
  else if (payment.date > now) errors.date = "The date cannot be in the future.";
  return { payment, errors };
}

/** A payment can be reversed once, and a reversal cannot be reversed. */
export const canReverse = (payment: Payment, payments: Payment[]) => !payment.reverses && !payments.some(({ reverses }) => reverses === payment.id);

/** The equal and opposite entry that cancels a payment. */
export const reversal = (payment: Payment, now: string): Omit<Payment, "id"> => ({ ...payment, date: now, amount: -payment.amount, reference: "", reverses: payment.id });

/** Why a transporter cannot be deleted, or nothing if it can. */
export function whyKeepTransporter(transporter: Transporter, trips: Trip[], payments: Payment[]) {
  const { trips: count, due } = account(transporter, trips, payments);
  if (count || payments.some(({ transporterId }) => transporterId === transporter.id)) return `${transporter.name} has entries in the ledger, so it cannot be deleted. You can mark it inactive instead.`;
  if (due) return `${transporter.name} has an opening balance of ₹${inr.format(due)}, so it cannot be deleted. You can mark it inactive instead.`;
  return "";
}

export const tripsOf = (party: Pick<Party, "id">, trips: Trip[]) => trips.filter(({ loads }) => loads.some(({ partyId }) => partyId === party.id));
/** Why a party cannot be deleted, or nothing if it can. */
export const whyKeepParty = (party: Party, trips: Trip[]) => (tripsOf(party, trips).length ? `${party.name} is on a booking, so it cannot be deleted. You can mark it inactive instead.` : "");
