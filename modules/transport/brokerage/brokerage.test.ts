import assert from "node:assert/strict";
import { test } from "node:test";
import { stateOf, totals } from "./brokerage.ts";

const trip = (received: number, dispute?: string) => ({ brokerage: 1500, received, pending: 1500 - received, dispute });

test("brokerage is pending until the transporter pays it", () => {
  assert.deepEqual([0, 500, 1500].map((received) => stateOf(trip(received))), ["Pending", "Partly received", "Received"]);
});

test("a dispute covers what is pending and ends once it is paid", () => {
  assert.deepEqual([500, 1500].map((received) => stateOf(trip(received, "Short weight"))), ["Disputed", "Received"]);
});

test("the parts add up to what is earned", () => {
  const rows = [trip(0), trip(500), trip(1500), trip(500, "Late")].map((one) => ({ ...one, state: stateOf(one) }));
  assert.deepEqual(totals(rows), { earned: 6000, received: 2500, pending: 2500, disputed: 1000 });
});
