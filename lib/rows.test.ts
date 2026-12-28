import assert from "node:assert/strict";
import { test } from "node:test";
import { pageNumbers } from "./rows.ts";

test("page numbers leave gaps only where pages are left out", () => {
  assert.deepEqual([pageNumbers(1, 1), pageNumbers(1, 9), pageNumbers(5, 9), pageNumbers(4, 5), pageNumbers(9, 9)], [[1], [1, 2, 0, 9], [1, 0, 4, 5, 6, 0, 9], [1, 2, 3, 4, 5], [1, 0, 8, 9]]);
});
