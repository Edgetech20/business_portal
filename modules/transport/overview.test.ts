import assert from "node:assert/strict";
import { test } from "node:test";
import { axisTicks } from "./dashboard/ticks.ts";
import { percentChange } from "./overview.ts";

test("percent change is signed, rounded and empty without a base", () => {
  assert.deepEqual([percentChange(118, 100), percentChange(50, 100), percentChange(1001, 1000), percentChange(5, 0)], ["+18%", "\u221250%", "0%", ""]);
});

test("axis ticks are round, reach the largest value and end at 0", () => {
  assert.deepEqual(axisTicks(7600), [8000, 6000, 4000, 2000, 0]);
  assert.deepEqual(axisTicks(158200), [200000, 150000, 100000, 50000, 0]);
  assert.deepEqual(axisTicks(3), [3, 2, 1, 0]);
  assert.deepEqual(axisTicks(10), [10, 5, 0]);
  assert.deepEqual(axisTicks(0), [1, 0]);
});
