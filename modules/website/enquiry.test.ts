import assert from "node:assert/strict";
import { test } from "node:test";
import { ORIGINAL, sizesOf } from "./content.ts";
import { readLoad, readOffer, sizeFor, whatsapp } from "./enquiry.ts";

const { texts } = ORIGINAL;

test("the lorry is the smallest that carries the weight", () => {
  assert.deepEqual([1, 10, 11, 19, 26, 40, 90].map((tonnes) => sizeFor(tonnes, sizesOf(texts)).tyres), [6, 6, 10, 10, 14, 18, 18]);
});

test("a load becomes a request, and lorries an offer", () => {
  assert.deepEqual(Object.keys(readLoad({ from: " ", tonnes: "41" }, texts).errors), ["from", "to", "material", "tonnes", "name", "phone"]);
  const good = { from: "Burdwan", to: "Patna", material: "Rice & dal", tonnes: "12", name: " Asha  Roy ", phone: "+91 98765 43210" };
  assert.deepEqual(readLoad(good, texts), { errors: {}, load: { from: "Burdwan", to: "Patna", material: "Rice & dal", tonnes: 12, tyres: 10, name: "Asha Roy", phone: "9876543210" } });
  assert.deepEqual(Object.keys(readLoad({ ...good, name: "x".repeat(61) }, texts).errors), ["name"]);
  const link = new URL(whatsapp("Rice & dal", "9876543210"));
  assert.equal(link.pathname, "/919876543210");
  assert.equal(link.searchParams.get("text"), "Rice & dal");
  assert.equal(new URL(whatsapp("Hi", "")).pathname, "/");

  const offer = { name: "Asha Roy", phone: "9876543210", lorries: "3", numbers: "wb 41-a 1234, WB41B5678; wb41a1234,", town: "Asansol" };
  assert.deepEqual(readOffer(offer), { errors: {}, offer: { ...offer, lorries: 3, numbers: "WB41A1234,WB41B5678" } });
  const bad = (form: object) => Object.keys(readOffer({ ...offer, ...form }).errors);
  assert.deepEqual(Object.keys(readOffer({}).errors), ["name", "phone", "lorries", "numbers", "town"]);
  assert.deepEqual([bad({ numbers: "ABC" }), bad({ lorries: "1" }), bad({ lorries: "2.5" }), bad({ lorries: "50" })], [["numbers"], ["numbers"], ["lorries"], []]);
});
