import assert from "node:assert/strict";
import { test } from "node:test";
import { isNight } from "../../lib/night.ts";

test("night runs from 6 pm to 6 am, India time", () => {
  const at = (time: string) => isNight(Date.parse(`2026-12-24T${time}+05:30`));
  assert.deepEqual(["00:00", "05:59", "06:00", "12:00", "17:59", "18:00", "23:59"].map(at), [true, true, false, false, false, true, true]);
});
