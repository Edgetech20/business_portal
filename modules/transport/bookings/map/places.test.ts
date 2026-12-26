import assert from "node:assert/strict";
import { test } from "node:test";
import { findPlace, fit, kilometres, move, SIZE, suggest } from "./places.ts";

test("towns are found by usual, old and full names", () => {
  assert.equal(findPlace(" burdwan ")?.state, "West Bengal");
  assert.equal(findPlace("Bardhaman"), findPlace("Burdwan"));
  assert.equal(findPlace("Calcutta")?.name, "Kolkata");
  assert.equal(findPlace("Durgapur")?.state, "West Bengal");
  assert.equal(findPlace("Durgapur, Maharashtra")?.state, "Maharashtra");
  assert.equal(findPlace("Nowhere at all"), undefined);
  assert.equal(findPlace(""), undefined);
});

test("every suggestion leads back to the town it names", () => {
  assert.deepEqual(suggest("k"), []);
  assert.equal(suggest("kolk")[0].value, "Kolkata");
  for (const { value, state } of suggest("dur")) assert.equal(findPlace(value)?.state, state);
});

test("zooming keeps the spot under the pointer, and the map cannot be lost", () => {
  const view = fit([findPlace("Burdwan")!, findPlace("Kolkata")!], 700, 750);
  const at = { x: 200, y: 500 };
  const near = move(view, 700, 750, { times: 2, at });
  assert.ok(Math.abs((at.x - near.x) / near.scale - (at.x - view.x) / view.scale) < 1e-9 && near.scale === view.scale * 2);
  assert.equal(move(view, 700, 750, { times: 1e6 }).scale, 120);
  assert.equal(move(view, 700, 750, { times: 1e-6 }).scale, fit([], 700, 750).scale);
  const far = move(view, 700, 750, { dx: 1e9, dy: -1e9 });
  assert.deepEqual([far.x, far.y], [350, 375 - SIZE.height * far.scale]);
});

test("distance is close to the real one, and both towns fit the box", () => {
  const [a, b] = [findPlace("Burdwan")!, findPlace("Kolkata")!];
  assert.ok(Math.abs(kilometres(a, b) - 93) < 5);
  for (const [w, h] of [[700, 750], [330, 190]]) {
    for (const points of [[a, b], [a, findPlace("Mumbai")!], [a, a], [a]]) {
      const view = fit(points, w, h);
      for (const { x, y } of points) assert.ok(x * view.scale + view.x > 20 && x * view.scale + view.x < w - 20 && y * view.scale + view.y > 20 && y * view.scale + view.y < h - 20);
    }
  }
});
