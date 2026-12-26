import assert from "node:assert/strict";
import { test } from "node:test";
import { readExpense } from "./expense.ts";

const NOW = "2026-12-24";
const read = (form: Record<string, string>) => readExpense({ category: "Salaries", amount: "24,000", date: NOW, mode: "Cash", ...form }, NOW);
const bad = (form: Record<string, string>) => Object.keys(read(form).errors);

test("an expense needs a category, a whole amount and a date that has come", () => {
  assert.deepEqual([bad({}), read({}).expense.amount], [[], 24000]);
  assert.deepEqual([bad({ category: "" }), bad({ category: "Lunch" }), bad({ amount: "10.5" }), bad({ amount: "" }), bad({ date: "2026-12-25" })], [["category"], ["category"], ["amount"], ["amount"], ["date"]]);
  assert.deepEqual([bad({ category: "Other" }), bad({ category: "Other", note: "Festival gifts" })], [["note"], []]);
});
