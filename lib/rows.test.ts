import assert from "node:assert/strict";
import { test } from "node:test";
import { pageNumbers } from "./rows.ts";
import { toXlsx } from "./xlsx.ts";

test("page numbers leave gaps only where pages are left out", () => {
  assert.deepEqual([pageNumbers(1, 1), pageNumbers(1, 9), pageNumbers(5, 9), pageNumbers(4, 5), pageNumbers(9, 9)], [[1], [1, 2, 0, 9], [1, 0, 4, 5, 6, 0, 9], [1, 2, 3, 4, 5], [1, 0, 8, 9]]);
});

test("an Excel file keeps amounts as numbers and text as text", () => {
  const file = new TextDecoder().decode(toXlsx([["Name", "Due"], ["=1+1 <A & B>\u0001 ₹", -5]]));
  assert.deepEqual([file.startsWith("PK\u0003\u0004"), file.includes('preserve">=1+1 &lt;A &amp; B&gt; ₹</t>'), file.includes("<c><v>-5</v></c>")], [true, true, true]);
});
