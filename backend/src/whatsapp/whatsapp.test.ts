// A pretend WhatsApp: no network, no database and no real messages.
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import type { PrismaClient } from "../../generated/client.ts";

const { office, tools } = await import("./whatsapp.ts");
await import("qrcode"); // loaded now, so a busy computer does not use up the short idle time

let opened = 0;
let running = 0;
let most = 0;
let next: "scan" | "open" | "pair" | number = "scan";
let answer: string | null = "";
const sent: { text?: string; at: number; caption?: string; fileName?: string }[] = [];
class Socket {
  ev = new EventEmitter();
  ws = new EventEmitter();
  user = { id: "919876543210:7@s.whatsapp.net" };
  constructor() {
    opened++;
    most = Math.max(most, ++running);
    setTimeout(() => {
      if (next === "scan") this.ev.emit("connection.update", { qr: "code" });
      else if (next === "open") this.ev.emit("connection.update", { connection: "open" });
      else {
        const statusCode = next === "pair" ? 515 : next;
        if (next === "pair") next = "open";
        this.ev.emit("connection.update", { connection: "close", lastDisconnect: { error: { message: "", output: { statusCode } } } });
      }
    }, 20);
  }
  async end() { await wait(20); running--; }
  async logout() { next = "scan"; }
  async onWhatsApp(phone: string) { return phone.endsWith("0") ? [{ jid: `${phone}@s.whatsapp.net`, exists: true }] : []; }
  async sendMessage(_: string, content: { text?: string; caption?: string; fileName?: string }, { messageId: id }: { messageId: string }) {
    sent.push({ ...content, at: Date.now() });
    if (answer !== null) setTimeout(() => this.ws.emit("CB:ack,class:message", { attrs: { id, ...(answer && { error: answer }) } }), 20);
    return { message: { conversation: content.text } };
  }
}
let made = 0;
const { BufferJSON, initAuthCreds, proto } = await import("baileys");
tools.load = async () => ({ makeWASocket: () => new Socket(), BufferJSON, initAuthCreds, proto, generateMessageIDV2: () => `id${made++}` }) as unknown as Awaited<ReturnType<typeof tools.load>>;
Object.assign(tools, { idle: 800, gap: 150, confirm: 300 });

let phone = "9876543210";
const rows = new Map<string, string>([["creds", JSON.stringify({ old: true })]]);
const whatsappLogin = {
  findUnique: async ({ where: { business_name: { business, name } } }: { where: { business_name: { business: string; name: string } } }) => (business === "trading" && rows.has(name) ? { name, value: rows.get(name) } : null),
  upsert: async ({ create: { name, value } }: { create: { name: string; value: string } }) => void rows.set(name, value),
  deleteMany: async () => rows.clear(),
};
const prisma = { whatsappLogin, log: { create: async () => ({}) } } as unknown as PrismaClient;
const trader = office("trading", "Trader");
const call = (route: string, _ = {}, owner = true) => trader.connection(route, prisma, owner);
const send = (text: string) => trader.send(prisma, phone, "A", text);
const until = async (state: string) => {
  for (let tries = 0; tries < 300; tries++) {
    if ((await call("GET ")).state === state) return;
    await wait(10);
  }
  assert.fail(`never ${state}, but ${JSON.stringify(await call("GET "))}`);
};

test("one linked number sends for everyone, and connects only to send", async () => {
  await assert.rejects(send("early"), /not connected/);
  for (const route of ["POST /connect", "POST /disconnect"]) await assert.rejects(call(route, {}, false), /Only the owner/);
  assert.equal(opened, 0);

  // The code is the owner's alone, and one nobody scans is not a link
  await call("POST /connect");
  await until("scan");
  assert.deepEqual([(await call("GET ")).qr.startsWith("data:image"), (await call("GET ", {}, false)).qr], [true, ""]);
  await until("off");
  assert.match((await call("GET ")).problem, /not scanned/);

  // WhatsApp closes the first connection right after a scan
  next = "pair";
  await call("POST /connect");
  await until("ready");
  await until("idle");
  await wait(40);
  assert.deepEqual([running, opened, (await call("GET ")).phone], [0, 3, "919876543210"]);

  // Two at once use one connection, one after the other
  await Promise.all([send("one"), send("two")]);
  assert.deepEqual([sent.map(({ text }) => text), opened, sent[1].at - sent[0].at >= 145], [["one", "two"], 4, true]);

  // Only what WhatsApp accepted counts as sent
  answer = "463";
  await assert.rejects(send("refused"), /refused/);
  answer = null;
  await assert.rejects(send("silent"), /did not confirm/);
  answer = "";
  phone = "9876543211";
  await assert.rejects(send("nobody"), /not on WhatsApp/);
  phone = "9876543210";

  await until("idle");
  await send("after closing");
  await trader.send(prisma, phone, "A", "with a file", { name: "Invoice 1.pdf", data: Buffer.from("%PDF") });
  assert.deepEqual([sent.at(-1)!.text, sent.at(-1)!.caption, sent.at(-1)!.fileName], [undefined, "with a file", "Invoice 1.pdf"]);
  assert.equal(most, 1);
  await until("idle");
  assert.equal((await call("POST /disconnect")).state, "off");
  assert.equal(rows.size, 0); // the login is gone from the server too
  await assert.rejects(send("late"), /not connected/);

  // Unlinked from the phone, or blocked, while the portal was away
  for (const [code, words] of [[401, /unlinked/], [403, /blocked/]] as const) {
    next = "open";
    await call("POST /connect");
    await until("ready");
    await until("idle");
    next = code;
    await assert.rejects(send("lost"), words);
    assert.equal((await call("GET ")).state, "off");
  }
  // No network is not the end of the link
  next = "open";
  await call("POST /connect");
  await until("ready");
  await until("idle");
  next = 408;
  await assert.rejects(send("no network"), /could not be reached/);
  next = "open";
  await send("network is back");

  // Transport has its own number, so Trader's link is not its link
  const transport = office("transport", "Transport");
  assert.equal((await transport.connection("GET ", prisma, true)).state, "off");
  await assert.rejects(transport.send(prisma, "9876543210", "A", "from transport"), /not connected.*WhatsApp page/);
});
