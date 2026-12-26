import assert from "node:assert/strict";
import { test } from "node:test";
import { rateFor, readRate } from "./rates.ts";

const RATES = [{ id: 1, tyres: 12, tonnes: 25, amount: 1500 }, { id: 2, tyres: 12, tonnes: 21, amount: 1200 }, { id: 3, tyres: 14, tonnes: 30, amount: 2000 }];

test("a lorry gets the smallest rate that covers its tyres and capacity", () => {
  const amount = (tyres: number, tonnes: number) => rateFor({ tyres, tonnes }, RATES)?.amount;
  assert.deepEqual([amount(12, 20), amount(12, 21), amount(12, 21.5), amount(12, 26), amount(10, 5), amount(14, 5)], [1200, 1200, 1500, undefined, undefined, 2000]);
});

test("a rate needs tyres, capacity and amount, and cannot repeat", () => {
  const bad = (form: Record<string, string>, others = RATES) => Object.keys(readRate({ tyres: "12", tonnes: "18", amount: "1,100", ...form }, others).errors);
  assert.deepEqual([bad({}), bad({ tonnes: "21" }), bad({ tonnes: "21" }, [RATES[0]])], [[], ["tonnes"], []]);
  assert.deepEqual([bad({ tyres: "" }), bad({ tonnes: "0" }), bad({ amount: "" }), bad({ amount: "10.5" })], [["tyres"], ["tonnes"], ["amount"], ["amount"]]);
});
