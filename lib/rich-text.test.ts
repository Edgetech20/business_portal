import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanRich } from "./rich-text.ts";

test("formatted text keeps its lists and bold, and nothing that can run", () => {
  assert.equal(cleanRich('<div style="color:red"><strong>Pay</strong> in <em>7</em> days &amp; sign</div>'), "<p><b>Pay</b> in <i>7</i> days &amp; sign</p>");
  assert.equal(cleanRich('<ol><li onclick="x()">One<br></li></ol>'), "<ol><li>One<br></li></ol>");
  for (const bad of ['<img src=x onerror=alert(1)>', "<scr<b>ipt>alert(1)</script>", '<b title=">" onclick="x()">a</b>', "<svg/onload=alert(1)>", "<<b>img src=x onerror=alert(1)>", "<img src=x onerror=alert(1)"]) {
    const clean = cleanRich(bad);
    assert.equal(clean.replace(/<\/?(b|i|u|ol|ul|li|p|br)>/g, "").includes("<"), false, clean);
    assert.equal(cleanRich(clean), clean);
  }
  assert.equal(cleanRich("<p><br></p><p>&nbsp;</p>"), "");
});
