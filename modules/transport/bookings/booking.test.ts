import assert from "node:assert/strict";
import { test } from "node:test";
import { tripMoney } from "../ledger/ledger.ts";
import { SAMPLE_PAYMENTS, SAMPLE_TRIPS } from "../sample.ts";
import { SAMPLE_TRANSPORTERS } from "../transporters/sample.ts";
import { activity, nextStep, readBooking, readDocument, readStep, stepBack, whyNotStart } from "./booking.ts";

const NOW = "2026-12-24";
const order = { partyId: "1", date: NOW, from: "Burdwan", to: "Kolkata" };
const lorry = { ...order, vehicle: SAMPLE_TRANSPORTERS[0].vehicles[1].number, driver: "Ravi", driverPhone: "98765 43210", brokerage: "2,500" };
const bad = (form: Record<string, string>, current?: Parameters<typeof readBooking>[1]) => Object.keys(readBooking(form, current, SAMPLE_TRANSPORTERS, NOW).errors);
const trip = (id: number) => SAMPLE_TRIPS.find((one) => one.id === id)!;

test("an order can be saved before its lorry is booked", () => {
  const { booking, errors } = readBooking({ ...order, vehicle: " ", brokerage: "5" }, undefined, SAMPLE_TRANSPORTERS, NOW);
  assert.deepEqual([errors, booking.vehicle, booking.brokerage], [{}, "", 0]);
  assert.deepEqual([bad(lorry), readBooking(lorry, undefined, SAMPLE_TRANSPORTERS, NOW).booking.brokerage], [[], 2500]);
  assert.deepEqual(bad({}), ["partyId", "from", "to", "date"]);
  assert.deepEqual(bad({ ...lorry, driverPhone: "12", brokerage: "" }), ["driverPhone", "brokerage"]);
  for (const brokerage of ["-1", "10.5", "abc"]) assert.deepEqual(bad({ ...lorry, brokerage }), ["brokerage"]);
  // The number decides whose lorry it is, however it is typed
  const { booking: typed } = readBooking({ ...lorry, vehicle: SAMPLE_TRANSPORTERS[1].vehicles[0].number.toLowerCase().replace("wb41", "wb 41-") }, undefined, SAMPLE_TRANSPORTERS, NOW);
  assert.deepEqual([typed.transporterId, typed.vehicle, typed.driverPhone], [2, SAMPLE_TRANSPORTERS[1].vehicles[0].number, "9876543210"]);
  assert.deepEqual(bad({ ...lorry, vehicle: "WB41Z9999" }), ["vehicle"]); // nobody's
  assert.deepEqual(bad({ ...lorry, vehicle: SAMPLE_TRANSPORTERS[5].vehicles[0].number }), ["vehicle"]); // inactive
  assert.deepEqual(bad({ ...order, tonnes: "101", date: "2026-12-25" }), ["tonnes", "date"]);
});

test("each load has its own party, goods and route, and the lorry one brokerage", () => {
  const two = { ...lorry, partyId2: "1", material2: "Rice", tonnes2: "6", from2: "Durgapur", to2: "Howrah", unloadAt2: "Gate 2" }; // the same party again
  const { booking, errors } = readBooking(two, undefined, SAMPLE_TRANSPORTERS, NOW);
  assert.deepEqual([errors, booking.loads.map(({ partyId, from, to, unloadAt }) => [partyId, from, to, unloadAt]), booking.brokerage], [{}, [[1, "Burdwan", "Kolkata", ""], [1, "Durgapur", "Howrah", "Gate 2"]], 2500]);
  assert.deepEqual(bad({ ...two, partyId2: "", tonnes2: "-1", from2: "", to2: " " }), ["partyId2", "tonnes2", "from2", "to2"]);
  assert.deepEqual(bad({ ...two, partyId3: "2" }), ["from3", "to3"]);
});

test("brokerage already received limits what can change", () => {
  const current = tripMoney(trip(2207), SAMPLE_PAYMENTS); // transporter 1, 1200 of 2500 received
  const same = { ...lorry, partyId: "5", vehicle: current.vehicle };
  assert.deepEqual(bad(same, current), []);
  assert.deepEqual(bad({ ...same, partyId: "1", brokerage: "1200" }, current), []); // parties owe nothing, so they can change
  assert.deepEqual(bad({ ...same, brokerage: "1199" }, current), ["brokerage"]);
  assert.deepEqual(bad({ ...same, vehicle: SAMPLE_TRANSPORTERS[1].vehicles[0].number }, current), ["vehicle"]);
  assert.deepEqual(bad({ ...same, vehicle: "" }, { ...current, received: 0 }), ["vehicle"]); // already on the road
});

test("a trip starts only with a free lorry, then is delivered, in date order", () => {
  assert.match(whyNotStart(trip(2208), SAMPLE_TRIPS), /No lorry/);
  assert.equal(whyNotStart(trip(2205), SAMPLE_TRIPS), "");
  assert.match(whyNotStart({ ...trip(2205), vehicle: trip(2207).vehicle }, SAMPLE_TRIPS), /TB-2207/);
  const start = nextStep(trip(2205))!;
  assert.deepEqual([start.status, nextStep(trip(2207))?.status, nextStep(trip(2204))], ["In transit", "Completed", undefined]);
  assert.deepEqual(["2026-12-23", NOW, "2026-12-25", ""].map((date) => Boolean(readStep(date, trip(2205), start, NOW).date)), [true, false, true, true]);
  assert.deepEqual([stepBack(trip(2204)).status, stepBack(trip(2207)).started], ["In transit", ""]);
});

test("a document needs a number or a safe file", () => {
  const read = (number: string, file?: File) => Object.keys(readDocument({ type: "Invoice", number }, file, NOW).errors);
  assert.deepEqual([read(""), read("LR 12"), read("", new File(["x"], "a.pdf", { type: "application/pdf" })), read("1", new File(["x"], "a.html", { type: "text/html" }))], [["number"], [], [], ["file"]]);
});

test("activity lists this booking only, newest first", () => {
  const list = activity(trip(2203), [{ id: 9, date: "2026-12-24", transporterId: 1, trip: 2203, amount: 5000, mode: "Cash", reference: "" }, { id: 8, date: NOW, transporterId: 1, trip: 1, amount: 1, mode: "Cash", reference: "" }], []);
  assert.deepEqual(list.map(({ title }) => title), ["Brokerage received", "Delivered", "Lorry left", "Order taken"]);
});
