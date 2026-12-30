import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLE_PARTIES, SAMPLE_PAYMENTS, SAMPLE_TRIPS } from "../sample.ts";
import { SAMPLE_TRANSPORTERS } from "../transporters/sample.ts";
import { account, canReverse, openItems, partyNames, readPayment, reversal, routeOf, statement, tripMoney, whyKeepParty, whyKeepTransporter, type Payment, type Trip } from "./ledger.ts";

const owner = { ...SAMPLE_TRANSPORTERS[0], opening: 1000 };
const load = (partyId: number, tonnes: number, to = "B") => ({ partyId, material: "", tonnes, from: "A", to, loadAt: "", unloadAt: "" });
const trip = (id: number, date: string, brokerage = 1500): Trip => ({ id, date, loads: [load(1, 4), load(2, 6)], transporterId: 1, vehicle: "WB41A1234", driver: "", driverPhone: "", brokerage, status: "Completed", started: date, delivered: date });
const pay = (id: number, trip: number, amount: number, transporterId = 1): Payment => ({ id, date: "2026-12-05", transporterId, trip, amount, mode: "Cash", reference: "" });
const TRIPS = [trip(1, "2026-12-01"), trip(2, "2026-12-05", 2000)];
const PAYMENTS = [pay(1, 1, 1200), pay(2, 0, 400), pay(3, 0, 50, 2)];

test("a trip's brokerage is counted once, even with two parties", () => {
  const { received, pending, tonnes } = tripMoney(TRIPS[0], PAYMENTS);
  assert.deepEqual([received, pending, tonnes], [1200, 300, 10]);
  assert.equal(account(owner, TRIPS, PAYMENTS).earned, 3500);
});

test("a party or a route is named once, however many loads it has", () => {
  const same = { loads: [load(1, 4), load(1, 2), load(2, 3, "C")] };
  assert.deepEqual([partyNames(same, SAMPLE_PARTIES), routeOf(same)], ["Sample Party A and Sample Party B", "A to B, A to C"]);
});

test("an account, its statement and its open items agree", () => {
  assert.deepEqual(account(owner, TRIPS, PAYMENTS), { trips: 2, opening: 1000, earned: 3500, received: 1600, due: 2900 });
  assert.deepEqual(statement(owner, TRIPS, PAYMENTS).map(({ balance }) => balance), [1000, 2500, 4500, 3300, 2900]);
  assert.deepEqual(statement(owner, TRIPS, PAYMENTS).map(({ vehicle }) => Boolean(vehicle)), [false, true, true, true, false]);
  assert.deepEqual(openItems(owner, TRIPS, PAYMENTS), [{ trip: 0, due: 600 }, { trip: 1, due: 300 }, { trip: 2, due: 2000 }]);
  assert.deepEqual(openItems(owner, TRIPS, [...PAYMENTS, pay(4, 1, 300)]).map(({ trip: id }) => id), [0, 2]);
});

test("a reversal puts the money back and keeps both entries", () => {
  const all = [...PAYMENTS, { ...reversal(PAYMENTS[0], "2026-12-06"), id: 4 }];
  assert.equal(tripMoney(TRIPS[0], all).pending, 1500);
  assert.equal(statement(owner, TRIPS, all).at(-1)?.balance, 4100);
  assert.deepEqual(all.map((one) => canReverse(one, all)), [false, true, true, false]);
});

test("a payment must be a whole amount within what is left, and not in the future", () => {
  const bad = (form: Record<string, string>) => Object.keys(readPayment({ amount: "500", date: "2026-12-05", mode: "Cash", ...form }, 8000, "2026-12-05").errors);
  assert.deepEqual(bad({}), []);
  assert.deepEqual(bad({ amount: "8,000" }), []);
  for (const amount of ["", "0", "-5", "10.5", "abc", "8001"]) assert.deepEqual(bad({ amount }), ["amount"]);
  for (const date of ["", "2026-12-06"]) assert.deepEqual(bad({ date }), ["date"]);
});

test("anyone with entries or a balance is kept", () => {
  assert.match(whyKeepTransporter(owner, TRIPS, []), /entries in the ledger/);
  assert.match(whyKeepTransporter(owner, [], [pay(1, 0, 1000)]), /entries in the ledger/);
  assert.match(whyKeepTransporter(owner, [], []), /opening balance of ₹1,000/);
  assert.equal(whyKeepTransporter({ ...owner, opening: 0 }, [], []), "");
  assert.match(whyKeepParty(SAMPLE_PARTIES[1], TRIPS), /on a booking/);
  assert.equal(whyKeepParty(SAMPLE_PARTIES[2], TRIPS), "");
});

test("nothing in the sample is overpaid", () => {
  for (const one of SAMPLE_TRIPS.map((sample) => tripMoney(sample, SAMPLE_PAYMENTS))) assert.ok(one.pending >= 0 && (one.brokerage > 0 || !one.transporterId));
});
