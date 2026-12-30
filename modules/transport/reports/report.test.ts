import assert from "node:assert/strict";
import { test } from "node:test";
import type { Lists } from "../lists.ts";
import { SAMPLE_EXPENSES, SAMPLE_PARTIES, SAMPLE_PAYMENTS, SAMPLE_RATES, SAMPLE_TRIPS } from "../sample.ts";
import { SAMPLE_TRANSPORTERS } from "../transporters/sample.ts";
import { daysOf, lastMonths, report } from "./report.ts";

const LISTS: Lists = { parties: SAMPLE_PARTIES, transporters: SAMPLE_TRANSPORTERS, trips: SAMPLE_TRIPS, payments: SAMPLE_PAYMENTS, expenses: SAMPLE_EXPENSES, rates: SAMPLE_RATES, documents: [], templates: [], requests: [], offers: [] };
const sum = <Row>(rows: Row[], amount: (row: Row) => number) => rows.reduce((total, row) => total + amount(row), 0);

test("periods start and end on the right days", () => {
  assert.deepEqual(daysOf("month", "2026-12-25"), { from: "2026-12-01", to: "2026-12-25" });
  assert.deepEqual(daysOf("last", "2026-01-31"), { from: "2025-12-01", to: "2025-12-31" });
  assert.deepEqual(daysOf("last", "2028-03-10"), { from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual([daysOf("year", "2026-12-25").from, daysOf("year", "2026-03-31").from], ["2026-04-01", "2025-04-01"]);
});

test("every table adds up to the totals", () => {
  const { totals, months, parties, transporters, categories } = report(LISTS, "2026-12-01", "2026-12-25");
  assert.deepEqual([totals.trips, totals.brokerage, totals.received, totals.expenses], [15, 23200, 15400, 48300]);
  assert.equal(totals.profit, totals.brokerage - totals.expenses);
  for (const key of ["trips", "brokerage", "received", "expenses", "profit"] as const) assert.equal(sum(months, (one) => one[key]), totals[key]);
  assert.deepEqual([sum(transporters, ({ earned }) => earned), sum(transporters, ({ received }) => received), sum(categories, ({ amount }) => amount)], [totals.brokerage, totals.received, totals.expenses]);
  assert.deepEqual([totals.due, sum(parties, ({ trips }) => trips)], [174000, 16]); // one lorry carried goods for two parties
});

test("dates limit what moved, not what is due", () => {
  const { totals } = report(LISTS, "2026-12-24", "2026-12-24");
  assert.deepEqual([totals.trips, totals.brokerage, totals.received, totals.expenses, totals.due], [4, 5100, 1900, 0, 174000]);
  assert.deepEqual([report(LISTS, "2025-01-01", "2025-01-31").months, report(LISTS, "2025-01-01", "2025-01-31").totals.brokerage], [[], 0]);
});

test("the dashboard's months end with this one and agree with the report", () => {
  const months = lastMonths(LISTS, "2026-12-25");
  const { month, trips, brokerage, due, expenses } = months.at(-1)!;
  assert.deepEqual([months.length, months[0].month, month, trips, due, expenses], [12, "2026-01", "2026-12", 15, 174000, 48300]);
  assert.equal(brokerage, report(LISTS, "", "").totals.brokerage);
  assert.deepEqual([months[10].trips, months[10].due], [0, sum(SAMPLE_TRANSPORTERS, ({ opening }) => opening)]);
});
