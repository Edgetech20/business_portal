// A pretend WhatsApp: no Chrome, no database and no real messages.
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import type { PrismaClient } from "../../generated/client.ts";

const folder = (process.env.WHATSAPP_DIR = mkdtempSync(join(tmpdir(), "joy-guru-whatsapp-")));
after(() => rmSync(folder, { recursive: true, force: true }));
const { tools, whatsapp } = await import("./whatsapp.ts");

let opened = 0;
let running = 0;
let most = 0;
let slow = 0;
let scan = true;
const sent: string[] = [];
class Client extends EventEmitter {
  info = { wid: { user: "919876543210" } };
  async initialize() {
    opened++;
    most = Math.max(most, ++running);
    await wait(20);
    if (scan) this.emit("qr", "code");
    else this.emit("ready");
  }
  async destroy() { await wait(20); running = 0; }
  async logout() { scan = true; }
  async getNumberId(id: string) { return { _serialized: id }; }
  async sendMessage(_: string, text: string) { await wait(slow); assert.equal(running, 1); sent.push(text); }
}
tools.load = async () => ({ Client, LocalAuth: class {} }) as unknown as Awaited<ReturnType<typeof tools.load>>;
await import("qrcode"); // loaded now, so a busy computer does not use up the short idle time
tools.idle = 1000;

const prisma = { tradeContact: { findUnique: async () => ({ id: 1, name: "A", phone: "9876543210" }) } } as unknown as PrismaClient;
const call = async (route: string, body = {}) => (await whatsapp(route, body, prisma)) as { state: string; phone: string; problem: string };
const send = (text: string) => call("POST /send", { contactId: 1, text });
const until = async (state: string) => {
  for (let tries = 0; tries < 200; tries++) {
    if ((await call("GET ")).state === state) return;
    await wait(10);
  }
  assert.fail(`never ${state}, but ${JSON.stringify(await call("GET "))}`);
};

test("Chrome is open only while messages are being sent", async () => {
  await assert.rejects(send("early"), /not connected/);
  assert.equal(opened, 0);

  // A code nobody scans does not keep Chrome open, and is not a link
  await call("POST /connect");
  await until("scan");
  await until("off");
  assert.match((await call("GET ")).problem, /not scanned/);

  scan = false;
  await call("POST /connect");
  await until("ready");
  await until("idle");
  await wait(40);
  assert.deepEqual([running, opened, (await call("GET ")).phone], [0, 2, "919876543210"]); // looking does not open it

  // Two at once open one Chrome, and a slow message is not cut off
  slow = 1300;
  await Promise.all([send("one"), send("two")]);
  assert.deepEqual([sent.toSorted(), opened], [["one", "two"], 3]);
  slow = 0;
  await until("idle");
  await send("straight after closing");
  assert.deepEqual([opened, most], [4, 1]);

  await until("idle");
  assert.equal((await call("POST /disconnect")).state, "off");
  await assert.rejects(send("late"), /not connected/);

  // The phone removed the link while Chrome was closed
  scan = false;
  await call("POST /connect");
  await until("ready");
  await until("idle");
  scan = true;
  await assert.rejects(send("lost"), /not connected/);
  await call("POST /disconnect");
  assert.equal((await call("GET ")).state, "off");
});
