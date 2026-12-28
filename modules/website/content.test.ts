import assert from "node:assert/strict";
import { test } from "node:test";
import { contactHref, contactText, imageType, ORIGINAL, readDetail, readSection, readTexts, sizesOf } from "./content.ts";

test("the original texts pass their own checks, and mistakes do not", () => {
  const all = ORIGINAL.texts as unknown as Record<string, string>;
  for (const group of ["contact", "top", "plan", "owners", "names", "shown"]) assert.deepEqual(readTexts({ ...all, group }).errors, {}, group);
  const plan = (more: object) => Object.keys(readTexts({ ...all, group: "plan", ...more }).errors);
  assert.deepEqual([plan({ tonnes10: "9" }), plan({ tonnes18: "x" }), plan({ planTitle: " " })], [["tonnes10"], ["tonnes18"], ["planTitle"]]);
  assert.deepEqual(Object.keys(readTexts({ ...all, group: "contact", phone: "12", footerNote: "" }).errors), ["phone", "footerNote"]);
  assert.deepEqual(Object.keys(readTexts({ ...all, group: "shown", showPlan: "maybe" }).errors), ["showPlan"]);
  assert.deepEqual(readTexts({ group: "constructor", phone: "1" }).texts, {});
  assert.deepEqual(sizesOf(ORIGINAL.texts)[1], { tyres: 10, tonnes: 19 });
});

test("a section keeps only safe text, and a picture is known by its bytes", () => {
  assert.deepEqual(Object.keys(readSection({ title: " " }, null).errors), ["title"]);
  assert.deepEqual(readSection({ title: "A" }, { blocks: [{ key: "v", type: "video", fields: { video: "x" } }] }).errors, { "v.video": "Enter a link to a YouTube video." });
  assert.deepEqual([imageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), imageType(Buffer.from("<svg onload=x>")), imageType(Buffer.from("RIFF1234WEBPVP8 "))], ["image/jpeg", "", "image/webp"]);
});

test("contact details are checked by their kind", () => {
  const value = (kind: string, value: string) => { const { detail, errors } = readDetail({ kind, value }); return errors.value ? "refused" : detail.value; };
  assert.deepEqual([value("phone", "+91 98765 43210"), value("phone", "0342 256 1234"), value("phone", "call me"), value("whatsapp", "0342 256 1234")], ["9876543210", "0342 256 1234", "refused", "refused"]);
  assert.deepEqual([value("email", "a@b"), value("facebook", "facebook.com/joy"), value("map", "javascript:alert(1)"), value("hours", " "), value("hours", " Monday \r\n\n9 am ")], ["refused", "https://facebook.com/joy", "refused", "refused", "Monday\n9 am"]);
  const phone = (value: string) => ({ id: 1, kind: "phone", label: "", value }) as const;
  assert.deepEqual([contactText(phone("9876543210")), contactHref(phone("9876543210")), contactHref(phone("0342 256 1234"))], ["98765 43210", "tel:+919876543210", "tel:03422561234"]);
});
