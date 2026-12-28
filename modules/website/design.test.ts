import assert from "node:assert/strict";
import { test } from "node:test";
import { BLOCKS, cleanDesign, newBlock, PRESETS, problemsIn, readTable, safeLink, videoOf } from "./design.ts";

test("every ready-made section can be saved as it is", () => {
  for (const { name, make } of PRESETS) {
    const design = make();
    assert.deepEqual(cleanDesign(JSON.parse(JSON.stringify(design))), design, name);
    assert.deepEqual(problemsIn(design), {}, name);
  }
});

test("a design keeps only what is known and safe", () => {
  assert.deepEqual(cleanDesign(null).blocks, []);
  const { look, blocks } = cleanDesign({ look: { back: "url(x)", picture: "../1" }, blocks: [
    { type: "constructor" }, null,
    { key: "a", type: "text", span: 99, align: "up", fields: { html: '<p onclick="x()">Hi</p><script>', goes: "nowhere", extra: "x" } },
    { key: "a", type: "picture", span: 3, fields: { picture: "7" } },
  ] });
  assert.deepEqual([look.back, look.picture, blocks.length], ["white", "", 2]);
  assert.deepEqual([blocks[0].span, blocks[0].align, blocks[0].fields.html, blocks[0].fields.goes, blocks[0].fields.extra], [BLOCKS.text.span, "left", "<p>Hi</p>", "plan", undefined]);
  assert.notEqual(blocks[1].key, "a"); // two blocks never share a key
  assert.deepEqual([blocks[1].span, blocks[1].fields.picture], [3, "7"]);
  assert.deepEqual(readTable('[["a"],["b","c"]]'), [["a", ""], ["b", "c"]]);
  assert.deepEqual(readTable("x"), [[""]]);
});

test("links go only to web pages, and videos only to YouTube", () => {
  assert.deepEqual(["example.com/a", "https://example.com", "javascript:alert(1)", "data:text/html,x", "x"].map(safeLink), ["https://example.com/a", "https://example.com/", "", "", ""]);
  assert.deepEqual(["https://www.youtube.com/watch?v=abcdefghijk", "youtu.be/abcdefghijk?t=3", "https://example.com/watch?v=abcdefghijk"].map(videoOf), ["abcdefghijk", "abcdefghijk", ""]);
  const wrong = [newBlock("button", 3, { goes: "link", link: "javascript:x" }), newBlock("video", 12, { video: "example.com" })];
  assert.deepEqual(Object.keys(problemsIn({ ...PRESETS[0].make(), blocks: wrong })), [`${wrong[0].key}.link`, `${wrong[1].key}.video`]);
});
