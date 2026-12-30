import assert from "node:assert/strict";
import { test } from "node:test";
import type { Lists } from "../lists.ts";
import { SAMPLE_PARTIES, SAMPLE_PAYMENTS, SAMPLE_TRIPS } from "../sample.ts";
import { SAMPLE_TRANSPORTERS } from "../transporters/sample.ts";
import { readTemplate, type Template } from "../../whatsapp/template.ts";
import { happened, letters, outgoing, reminders, RULES } from "./message.ts";

const NOW = "2026-12-24";
const template: Template = { id: 1, name: "T", event: "booked", recipient: "party", phone: "", days: 0, time: "", message: "{name} {material} {weight} {route}", active: true };
const lists: Lists = { parties: SAMPLE_PARTIES, transporters: SAMPLE_TRANSPORTERS, trips: SAMPLE_TRIPS, payments: SAMPLE_PAYMENTS, expenses: [], rates: [], documents: [], templates: [template], requests: [], offers: [] };
const trip = (id: number) => SAMPLE_TRIPS.find((one) => one.id === id)!;
const change = (id: number, to: object): Lists => ({ ...lists, trips: SAMPLE_TRIPS.map((one) => (one.id === id ? { ...one, ...to } : one)) });

test("a template is checked, and only those who pay brokerage can be told of it", () => {
  const bad = (form: Record<string, string>) => Object.keys(readTemplate({ name: "A", event: "booked", recipient: "party", message: "Hello {name}", ...form }, [template], RULES).errors);
  assert.deepEqual(bad({}), []);
  assert.deepEqual(bad({ name: "t", event: "x", recipient: "", message: "" }), ["name", "event", "recipient", "message"]);
  assert.deepEqual(bad({ message: "{nmae}" }), ["message"]);
  for (const recipient of ["party", "driver"]) assert.deepEqual([bad({ recipient, message: "{pending}" }), bad({ recipient, event: "received" })], [["message"], ["recipient"]]);
  assert.deepEqual(bad({ recipient: "transporter", message: "{pending}" }), []);
  assert.deepEqual(bad({ recipient: "other" }), ["phone"]);
  assert.deepEqual(bad({ recipient: "transporter", event: "pending", days: "", time: "25:00" }), ["days", "time"]);
});

test("each party is told of its own load, and blanks never stay in a message", () => {
  assert.deepEqual(letters(template, trip(2202), lists).map(({ phone, text }) => [phone, text]), [["9000000001", "Contact A Cement 14 tonnes Burdwan to Siliguri"], ["9000000002", "Contact B Rice 6 tonnes Durgapur to Malda"]]);
  assert.equal(letters({ ...template, message: "{driver} {name}" }, { ...trip(2207), driver: "" }, { ...lists, parties: SAMPLE_PARTIES.map((one) => ({ ...one, contact: "{vehicle}" })) })[0].text, "– {vehicle}");
  assert.deepEqual(letters({ ...template, recipient: "driver" }, trip(2208), lists), []); // no lorry yet
});

test("a change sends what it did, and old or undone entries send nothing", () => {
  const events = (after: Lists, before = lists) => happened(before, after, NOW).map(({ event }) => event);
  const lorry = { transporterId: 1, vehicle: "WB41A1010", driver: "", driverPhone: "" };
  assert.deepEqual(events(lists), []);
  assert.deepEqual(events(change(2208, lorry)), ["booked"]);
  assert.deepEqual(events(change(2205, { status: "In transit", started: NOW })), ["started"]);
  assert.deepEqual(events(change(2207, { status: "Completed", delivered: NOW })), ["delivered"]);
  assert.deepEqual(events(change(2207, { status: "Pending", started: "" })), []);
  assert.deepEqual(events(change(2205, { status: "In transit", started: "2026-12-10" })), []);
  assert.deepEqual(events(lists, { ...lists, trips: SAMPLE_TRIPS.filter(({ id }) => id !== 2207 && id !== 2194) }), ["added", "booked"]); // 2194 is ten days old
  const pay = { ...SAMPLE_PAYMENTS[0], id: 99, trip: 2207, date: NOW };
  assert.deepEqual([events({ ...lists, payments: [...SAMPLE_PAYMENTS, pay] }), events({ ...lists, payments: [...SAMPLE_PAYMENTS, { ...pay, reverses: 1 }] })], [["received"], []]);
  assert.equal(outgoing(lists, change(2208, lorry), NOW).length, 1);
  assert.equal(outgoing(lists, { ...change(2208, lorry), templates: [{ ...template, active: false }] }, NOW).length, 0);
});

test("a reminder goes on its day, at its time, while something is pending", () => {
  const due = (now: string, time: string, extra: Partial<Lists> = {}) => reminders({ ...lists, templates: [{ ...template, event: "pending", recipient: "transporter", days: 7, time: "10:00" }], trips: [trip(2204)], ...extra }, now, time).length; // delivered on the 24th
  assert.deepEqual([due("2026-12-30", "23:00"), due("2026-12-31", "09:59"), due("2026-12-31", "10:00"), due("2027-01-02", "00:00"), due("2027-01-10", "12:00")], [0, 0, 1, 1, 0]);
  assert.equal(due("2026-12-31", "10:00", { trips: [{ ...trip(2204), dispute: "Short weight" }] }), 0);
  assert.equal(due("2026-12-31", "10:00", { trips: [trip(2200)] }), 0); // paid in full
});
