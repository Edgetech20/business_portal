import assert from "node:assert/strict";
import { test } from "node:test";
import { compare } from "./log.ts";

test("a change is told by what differs, in words", () => {
  const contacts = [{ id: 1, name: "Maa Tara", phone: "9876543210", active: true }];
  assert.deepEqual(compare("trading", { contacts }, { contacts: [{ ...contacts[0], phone: "9876543211", active: false }] }), { record: "Maa Tara", details: [["Phone", "9876543210", "9876543211"], ["Active", "Yes", "No"]] });
  const bill = { id: 4, kind: "sale", number: "INV/26-27/001", contactId: 1, due: "", items: [{ productId: 9, name: "PPC", bags: 10 }] };
  const added = compare("trading", { contacts, bills: [], payments: [] }, { contacts, bills: [bill], payments: [{ id: 7, contactId: 1, amount: 500 }] });
  assert.equal(added.record, "INV/26-27/001, TP-0007");
  assert.deepEqual(added.details.slice(2), [["INV/26-27/001: Customer or supplier", "", "Maa Tara"], ["INV/26-27/001: Items", "", "Name PPC, Bags 10"], ["TP-0007: Customer or supplier", "", "Maa Tara"], ["TP-0007: Amount", "", "500"]]);
  assert.deepEqual(compare("trading", { bills: [bill] }, { bills: [] }).details[1], ["Number", "INV/26-27/001", ""]);
  assert.deepEqual(compare("trading", { business: { terms: "" } }, { business: { terms: "<ol><li><b>Pay</b> now</li></ol>" } }), { record: "Business details", details: [["Terms", "", "Pay now"]] });
  assert.deepEqual(compare("trading", { contacts }, { contacts }), { record: "", details: [] });
});
