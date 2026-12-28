import assert from "node:assert/strict";
import { test } from "node:test";
import { imageType, ORIGINAL, readSection, readTexts, sizesOf } from "./content.ts";

test("the original texts pass their own checks, and mistakes do not", () => {
  const all = ORIGINAL.texts as unknown as Record<string, string>;
  for (const group of ["contact", "top", "plan", "owners", "names"]) assert.deepEqual(readTexts({ ...all, group }).errors, {}, group);
  const plan = (more: object) => Object.keys(readTexts({ ...all, group: "plan", ...more }).errors);
  assert.deepEqual([plan({ tonnes10: "9" }), plan({ tonnes18: "x" }), plan({ planTitle: " " })], [["tonnes10"], ["tonnes18"], ["planTitle"]]);
  assert.deepEqual(Object.keys(readTexts({ group: "contact", phone: "12", email: "a", address: "B" }).errors), ["phone", "email"]);
  assert.deepEqual(readTexts({ group: "constructor", phone: "1" }).texts, {});
  assert.deepEqual(sizesOf(ORIGINAL.texts)[1], { tyres: 10, tonnes: 19 });
});

test("a section keeps only safe text, and a picture is known by its bytes", () => {
  assert.equal(readSection({ title: "A", text: '<p onclick="x()">Hi</p><script>' }).section.text, "<p>Hi</p>");
  assert.deepEqual([imageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), imageType(Buffer.from("<svg onload=x>")), imageType(Buffer.from("RIFF1234WEBPVP8 "))], ["image/jpeg", "", "image/webp"]);
});
