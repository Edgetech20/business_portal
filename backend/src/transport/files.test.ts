import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { keptFolder } from "./files.ts";

test("documents are kept where a Hostinger update does not replace them", () => {
  const site = "/home/u1/domains/admin.example.com";
  for (const inside of ["current/nodejs", "versions/42/nodejs"]) assert.equal(keptFolder("files", "", `${site}/hbuilds/${inside}`), `${site}/joy-guru-files`);
  assert.equal(keptFolder("files", "/home/u1/papers", `${site}/hbuilds/current/nodejs`), "/home/u1/papers");
  assert.equal(keptFolder("files", undefined, "/opt/app"), resolve("/opt/app", "backend/files"));
});
