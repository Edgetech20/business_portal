import assert from "node:assert/strict";
import { test } from "node:test";
import { ORIGINAL, sizesOf } from "./content.ts";
import { readLoad, readLorry, sizeFor, whatsapp } from "./enquiry.ts";

const { texts } = ORIGINAL;

test("the lorry is the smallest that carries the weight", () => {
  assert.deepEqual([1, 10, 11, 19, 26, 40, 90].map((tonnes) => sizeFor(tonnes, sizesOf(texts)).tyres), [6, 6, 10, 10, 14, 18, 18]);
});

test("a load and a lorry become WhatsApp messages", () => {
  assert.deepEqual(Object.keys(readLoad({ from: " ", tonnes: "5" }, texts).errors), ["from", "to", "material"]);
  const load = readLoad({ from: "Burdwan", to: "Patna", material: "Rice & dal", tonnes: "12" }, texts);
  assert.deepEqual(load.errors, {});
  const link = new URL(whatsapp(load.message, "9876543210"));
  assert.equal(link.pathname, "/919876543210");
  assert.match(link.searchParams.get("text")!, /From: Burdwan\nTo: Patna\nMaterial: Rice & dal\nWeight: 12 tonnes \(10-tyre lorry\)$/);
  assert.equal(new URL(whatsapp("Hi", "")).pathname, "/");

  assert.deepEqual(Object.keys(readLorry({ number: "ABC", tyres: "7" }, texts).errors), ["number", "tyres", "town"]);
  const lorry = readLorry({ number: "wb 41-a 1234", tyres: "12", town: "Asansol" }, texts);
  assert.deepEqual(lorry.errors, {});
  assert.match(lorry.message, /Lorry: WB 41 A 1234\nTyres: 12\nStands in: Asansol$/);
});
