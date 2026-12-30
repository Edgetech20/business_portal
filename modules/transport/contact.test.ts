import assert from "node:assert/strict";
import { test } from "node:test";
import { findRows, NO_FILTER, toCsv } from "../../lib/rows.ts";
import { readContact } from "./contact.ts";
import { SAMPLE_PARTIES } from "./sample.ts";
import { SAMPLE_TRANSPORTERS } from "./transporters/sample.ts";
import { formatVehicle, readTransporter, readVehicle } from "./transporters/transporter.ts";

const good = { name: "New Mills", phone: "98765 43210", city: "Burdwan" };
const keys = (errors: Record<string, string>) => Object.keys(errors).sort();

test("details are tidied before saving", () => {
  const { contact, errors } = readContact({ ...good, name: "  New   Mills ", phone: "+91 98765-43210", gstin: "19aaaaa9999a1z5" }, SAMPLE_PARTIES, "party");
  assert.deepEqual(errors, {});
  assert.deepEqual([contact.name, contact.phone, contact.gstin, contact.active], ["New Mills", "9876543210", "19AAAAA9999A1Z5", true]);
  assert.equal(readContact({ ...good, phone: "9198765432" }, [], "party").contact.phone, "9198765432"); // starts with 91 but is already 10 digits
});

test("missing, wrong and repeated details are refused", () => {
  const bad = (form: Record<string, string>) => keys(readContact({ ...good, ...form }, SAMPLE_PARTIES, "party").errors);
  assert.deepEqual(bad({ name: " ", phone: "", city: "" }), ["city", "name", "phone"]);
  assert.deepEqual(bad({ name: SAMPLE_PARTIES[0].name.toUpperCase() }), ["name"]);
  assert.deepEqual(bad({ phone: "12345" }), ["phone"]);
  assert.deepEqual(bad({ gstin: "19AAAAA" }), ["gstin"]);
  assert.deepEqual(bad({ gstin: SAMPLE_PARTIES[0].gstin }), ["gstin"]);
});

test("a transporter's PAN comes from the GSTIN and must match it", () => {
  const read = (form: Record<string, string>) => readTransporter({ ...good, ...form }, SAMPLE_TRANSPORTERS);
  assert.equal(read({ gstin: "19CCCCC1234C1Z5" }).details.pan, "CCCCC1234C");
  assert.deepEqual(keys(read({ gstin: "19CCCCC1234C1Z5", pan: "DDDDD1234D" }).errors), ["pan"]);
  assert.deepEqual(keys(read({ pan: "123" }).errors), ["pan"]);
  assert.deepEqual(keys(read({ pan: "ddddd1234d" }).errors), []);
  assert.equal(read({ opening: "1,50,000" }).details.opening, 150000);
  for (const opening of ["-5", "10.5", "abc"]) assert.deepEqual(keys(read({ opening }).errors), ["opening"]);
});

test("a vehicle number is checked and belongs to one transporter", () => {
  const [a, b] = SAMPLE_TRANSPORTERS;
  const read = (number: string, id?: number, tonnes = "21") => readVehicle({ number, type: "Trailer", tyres: "12", tonnes }, id, a, SAMPLE_TRANSPORTERS);
  assert.equal(read("wb 41-z 9999").vehicle.number, "WB41Z9999");
  for (const number of ["WB 41 Z 9999", "DL1AB1234", "22 BH 1234 AA"]) assert.deepEqual(read(number).errors, {});
  for (const number of ["", "WB41", "1234", b.vehicles[0].number, a.vehicles[1].number]) assert.deepEqual(keys(read(number, a.vehicles[0].id).errors), ["number"]);
  assert.deepEqual(read(a.vehicles[0].number, a.vehicles[0].id).errors, {}); // saving it unchanged is fine
  for (const tonnes of ["", "0", "-2", "abc", "101"]) assert.deepEqual(keys(read("WB41Z9999", undefined, tonnes).errors), ["tonnes"]);
  assert.equal(formatVehicle("WB41A1234"), "WB 41 A 1234");
});

test("a vehicle's driver is optional, and a licence belongs to one transporter", () => {
  const [a, b] = SAMPLE_TRANSPORTERS;
  const read = (form: Record<string, string>) => keys(readVehicle({ number: "WB41Z9999", type: "Trailer", tyres: "12", tonnes: "21", ...form }, undefined, a, SAMPLE_TRANSPORTERS).errors);
  assert.deepEqual(read({}), []);
  assert.deepEqual(read({ driver: "Ravi" }), []);
  assert.deepEqual(read({ driverPhone: "9876543210" }), ["driver"]);
  assert.deepEqual(read({ driver: "Ravi", driverPhone: "1", licence: "12" }), ["driverPhone", "licence"]);
  assert.deepEqual(read({ driver: "Ravi", licence: b.vehicles[0].licence }), ["licence"]);
  assert.deepEqual(read({ driver: "Ravi", licence: a.vehicles[0].licence }), []); // one driver, two lorries
});

test("search, status, dates and sort work together", () => {
  const rows = [{ name: "Alpha Burdwan", date: "2026-12-01", n: 2 }, { name: "Beta Durgapur", date: "2026-12-05", n: 3 }, { name: "Alpha Durgapur", date: "2026-12-09", n: 1 }];
  const list = (filter: object) => findRows(rows, { ...NO_FILTER, ...filter }, { text: ({ name }) => name, match: ({ n }, choice) => (choice === "big") === n > 1, date: ({ date }) => date, compare: (a, b) => a.n - b.n }).map(({ n }) => n);
  assert.deepEqual(list({}), [1, 2, 3]);
  assert.deepEqual(list({ down: true }), [3, 2, 1]);
  assert.deepEqual(list({ words: "durgapur alpha" }), [1]);
  assert.deepEqual(list({ choice: "big" }), [2, 3]);
  assert.deepEqual(list({ from: "2026-12-05", to: "2026-12-05" }), [3]);
});

test("exported text is quoted, and cannot run as a formula", () => {
  assert.equal(toCsv([["Name", "Due"], ['A "B", C', -5], ["=1+1", 0]]), 'Name,Due\r\n"A ""B"", C",-5\r\n\'=1+1,0');
});
