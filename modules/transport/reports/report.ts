import { account, tripsOf } from "../ledger/ledger.ts";
import type { Lists } from "../lists.ts";
import type { Month } from "../overview.ts";

export const PERIODS = { month: "This month", last: "Last month", year: "This financial year", all: "All time" };
export type Period = keyof typeof PERIODS;

/** First and last day of a period. An empty day means no limit. The financial year starts in April. */
export function daysOf(period: Period, now: string) {
  const [year, month] = now.split("-").map(Number);
  const day = (...parts: [number, number, number]) => new Date(Date.UTC(...parts)).toISOString().slice(0, 10);
  if (period === "month") return { from: day(year, month - 1, 1), to: now };
  if (period === "last") return { from: day(year, month - 2, 1), to: day(year, month - 1, 0) };
  if (period === "year") return { from: `${month < 4 ? year - 1 : year}-04-01`, to: now };
  return { from: "", to: "" };
}

const sum = <Row>(rows: Row[], amount: (row: Row) => number) => rows.reduce((total, row) => total + amount(row), 0);

/**
 * What was earned, received and spent between two dates. Trips count on their booking date and payments on their own.
 * What is due is always as of now, whatever the dates.
 */
export function report({ parties, transporters, trips, payments, expenses }: Lists, from: string, to: string) {
  const inside = ({ date }: { date: string }) => (!from || date >= from) && (!to || date <= to);
  const booked = trips.filter(inside);
  const moved = payments.filter(inside);
  const spent = expenses.filter(inside);

  const figures = (keep: (one: { date: string }) => boolean) => {
    const rows = booked.filter(keep);
    const brokerage = sum(rows, (trip) => trip.brokerage);
    const cost = sum(spent.filter(keep), (one) => one.amount);
    return { trips: rows.length, brokerage, received: sum(moved.filter(keep), (one) => one.amount), expenses: cost, profit: brokerage - cost };
  };

  const months = [...new Set([...booked, ...moved, ...spent].map(({ date }) => date.slice(0, 7)))].map((month) => ({ id: Number(month.replace("-", "")), month, ...figures(({ date }) => date.startsWith(month)) }));

  const byParty = parties
    .map((party) => {
      const own = tripsOf(party, booked);
      const tonnes = sum(own.flatMap(({ loads }) => loads).filter(({ partyId }) => partyId === party.id), (load) => load.tonnes);
      return { id: party.id, name: party.name, trips: own.length, tonnes: Math.round(tonnes * 1000) / 1000 };
    })
    .filter(({ trips: count }) => count);
  const byTransporter = transporters
    .map((one) => {
      const { trips: count, earned, received } = account(one, booked, moved);
      return { id: one.id, name: one.name, trips: count, earned, received, due: account(one, trips, payments).due };
    })
    .filter(({ trips: count, received, due }) => count || received || due);

  const cost = sum(spent, ({ amount }) => amount);
  const categories = [...new Set(spent.map(({ category }) => category))].map((category, i) => {
    const own = spent.filter((one) => one.category === category);
    const amount = sum(own, (one) => one.amount);
    return { id: i + 1, category, entries: own.length, amount, share: Math.round((amount / cost) * 100) };
  });

  return { totals: { ...figures(() => true), due: sum(byTransporter, ({ due }) => due) }, months, parties: byParty, transporters: byTransporter, categories };
}

/** The last twelve months for the dashboard, oldest first, each with what was due when it ended. */
export function lastMonths(lists: Lists, now: string): Month[] {
  const [year, month] = now.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7)).map((name) => {
    const end = `${name}-31`;
    const then = { ...lists, trips: lists.trips.filter(({ date }) => date <= end), payments: lists.payments.filter(({ date }) => date <= end) };
    return { month: name, ...report(then, `${name}-01`, end).totals };
  });
}
