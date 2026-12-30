import { setTimeout as wait } from "node:timers/promises";
import type { WASocket } from "baileys";
import { MAX_MESSAGE, type WhatsappStatus } from "../../../modules/whatsapp/status.ts";
import type { PrismaClient } from "../../generated/client.ts";
import { Refused } from "../http.ts";
import { note } from "../logs.ts";
import { readLogin, type Office } from "./whatsapp-login.ts";

// A trial of Baileys, which is not WhatsApp's own. WhatsApp can block the number, so link a spare one.

const OFF: WhatsappStatus = { state: "off", qr: "", phone: "", problem: "" };
/** Changed only by the tests. */
export const tools = {
  // Loaded when first needed, as most requests never use it
  load: async () => (await import("baileys")) as Pick<typeof import("baileys"), "makeWASocket" | "generateMessageIDV2" | "initAuthCreds" | "BufferJSON" | "proto">,
  /** Stays connected this long after a message, so the other phone can ask for it again if it could not read it. */
  idle: 3 * 60_000,
  gap: 4_000,
  confirm: 20_000,
};
const quiet = { level: "silent", child: () => quiet, trace() {}, debug() {}, info() {}, warn() {}, error() {} };

/** One business's linked number and its connection. `place` is where the owner connects it. */
export function office(business: Office, area: string, place: string) {
  let status = OFF;
  let client: WASocket | undefined;
  let closing: Promise<unknown> = Promise.resolve();
  let saving: Promise<unknown> = Promise.resolve();
  /** Waits until every key WhatsApp gave is in the database. */
  let saved = (): Promise<unknown> => Promise.resolve();
  let timer: NodeJS.Timeout | undefined;
  let waiting = 0;

  let db: PrismaClient;
  let number: string | undefined;
  /** The linked number, once a phone has really scanned the code. Read from the database at the first request. */
  const linked = () => number ?? "";
  function link(phone: string) {
    number = phone;
    saving = saving.then(() => db.whatsappLogin.upsert({ where: { business_name: { business, name: "linked" } }, create: { business, name: "linked", value: phone }, update: { value: phone } })).catch(console.error);
  }
  /** What the screens see. "idle" is linked and disconnected until the next message. */
  const current = (): WhatsappStatus => (status.state === "off" && linked() ? { ...status, state: "idle", phone: linked() } : status);

  /** Disconnects and keeps the link. */
  function close(problem = "") {
    const old = client;
    client = undefined;
    clearTimeout(timer);
    status = { ...OFF, problem };
    if (problem) void note(db, { kind: "error", area, title: "WhatsApp connection problem", details: [["Problem", "", problem]] });
    if (old) closing = old.end(undefined).catch(() => {}).then(() => Promise.all([saving, saved()]));
  }

  /** Disconnects and forgets the link. */
  function forget(problem = "") {
    link("");
    close(problem);
    closing = Promise.all([closing, saving]).then(() => db.whatsappLogin.deleteMany({ where: { business } })).catch(console.error);
  }

  /** Disconnects once nothing has been sent for a while. */
  function rest() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (waiting) return rest();
      close(status.state === "scan" ? "The code was not scanned in time. Connect again." : status.state === "starting" ? "WhatsApp took too long to connect. Try again." : "");
    }, tools.idle);
    timer.unref();
  }

  /** Kept to send again when the other phone could not read a message. */
  const sent = new Map<string, NonNullable<Awaited<ReturnType<WASocket["sendMessage"]>>>["message"]>();

  /** Connects to WhatsApp as a linked device. Messages come only from `send` below. */
  async function start(again = 0) {
    if (status.state !== "off" && !again) return;
    const opening: WhatsappStatus = { ...OFF, state: "starting", phone: linked() };
    status = opening;
    rest();
    try {
      await closing; // two connections with one login push each other out
      const [library, { default: qrcode }] = await Promise.all([tools.load(), import("qrcode")]);
      const login = await readLogin(db, library, business);
      if (status !== opening) return; // stopped while it was loading
      saved = login.saved;
      const mine = library.makeWASocket({
        auth: login.state,
        logger: quiet, // its own log can hold messages and keys
        browser: ["Joy Guru Portal", "Chrome", "1.0"],
        markOnlineOnConnect: false, // the phone keeps ringing for new messages
        syncFullHistory: false,
        shouldSyncHistoryMessage: () => false,
        emitOwnEvents: false,
        getMessage: async ({ id }) => sent.get(id ?? "") ?? undefined,
      });
      client = mine;
      mine.ev.on("creds.update", () => {
        saving = saving.then(login.saveCreds).catch(console.error);
      });
      mine.ev.on("connection.update", async ({ connection, qr: code, lastDisconnect }) => {
        if (client !== mine) return;
        if (code) {
          if (linked()) link(""); // a code means there is no link
          const qr = await qrcode.toDataURL(code, { margin: 1, width: 264 });
          if (client === mine && status.state !== "ready") status = { ...OFF, state: "scan", qr };
        }
        if (connection === "open") {
          const phone = mine.user?.id.split(/[:@]/)[0] ?? "";
          if (phone !== linked()) void note(db, { kind: "whatsapp", area, title: "WhatsApp number connected", record: `+${phone}` });
          link(phone);
          status = { ...OFF, state: "ready", phone };
          rest();
        }
        if (connection !== "close") return;
        const reason = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
        const { state: before } = status;
        if (reason === 515 && again < 3) { // WhatsApp asks for this right after a scan
          close();
          return void start(again + 1);
        }
        if (reason === 401) return forget("WhatsApp was unlinked. Connect again.");
        if (reason === 403) return forget("WhatsApp has blocked this number. Use Open WhatsApp instead.");
        if (before === "scan") return close("The code was not scanned in time. Connect again.");
        if (before === "ready") return close(); // connects again for the next message
        console.error("WhatsApp could not connect:", reason, lastDisconnect?.error?.message);
        close("WhatsApp could not be reached. Try again in a minute.");
      });
    } catch (error) {
      console.error(error);
      if (status === opening) close("WhatsApp could not be started on the server.");
    }
  }

  /** Connects if needed, and waits for it. Well inside Hostinger's limit of 120 seconds for a request. */
  async function open(): Promise<WASocket | undefined> {
    if (status.state === "off" && linked()) void start();
    for (const end = Date.now() + 45_000; status.state === "starting" && Date.now() < end; ) await wait(100);
    return status.state === "ready" ? client : undefined;
  }

  async function disconnect() {
    if (status.state === "starting" || status.state === "scan" || !linked()) return close();
    // Logging out also removes the portal from Linked devices on the phone, and needs a connection
    const old = await open();
    if (!old && linked()) throw new Refused(502, "WhatsApp could not be reached to disconnect it. Try again, or remove it from Linked devices on the phone.");
    client = undefined; // its closing is ours, not a problem to show
    await old?.logout().catch(() => {});
    client = old;
    forget();
    await closing;
  }

  async function deliver(phone: string, name: string, text: string) {
    const mine = await open();
    if (!mine) throw new Refused(409, status.problem || (linked() ? "WhatsApp is still connecting. Try again in a minute." : `WhatsApp is not connected. The owner can connect it ${place}.`));
    const { generateMessageIDV2 } = await tools.load();
    const id = generateMessageIDV2(mine.user?.id);
    let listen = (_: { attrs: Record<string, string> }) => {};
    try {
      const [found] = (await mine.onWhatsApp(`91${phone}`)) ?? [];
      if (!found?.exists) throw new Refused(409, `${name}'s number is not on WhatsApp.`);
      // sendMessage finishes when the message leaves this computer. Only this answer says that WhatsApp took it
      const answer = new Promise<string | undefined>((done) => {
        listen = ({ attrs }) => attrs.id === id && done(attrs.error ?? "");
        mine.ws.on("CB:ack,class:message", listen);
      });
      const message = await mine.sendMessage(found.jid, { text }, { messageId: id });
      sent.set(id, message?.message);
      if (sent.size > 100) sent.delete(sent.keys().next().value!);
      const problem = await Promise.race([answer, wait(tools.confirm, undefined, { ref: false })]);
      if (problem === undefined) throw new Refused(502, "WhatsApp did not confirm this message. Look at the chat on the office phone before sending it again.");
      if (problem) {
        console.error("WhatsApp refused a message:", problem);
        throw new Refused(502, "WhatsApp refused this message. The number may be restricted. Use Open WhatsApp instead.");
      }
    } catch (error) {
      if (error instanceof Refused) throw error;
      console.error(error);
      throw new Refused(502, "The connection to WhatsApp broke. Look at the chat on the office phone before sending it again.");
    } finally {
      mine.ws.off("CB:ack,class:message", listen);
    }
  }

  // ponytail: one message at a time with a gap, held in memory. A saved queue if they ever send many.
  let last: Promise<unknown> = Promise.resolve();
  function inTurn(work: () => Promise<void>) {
    waiting++;
    const result = last.then(work).finally(() => {
      waiting--;
      if (client) rest();
    });
    last = result.then(() => wait(tools.gap), () => {});
    return result;
  }

  /** Called before anything else, as the number is in the database. */
  async function prepare(prisma: PrismaClient) {
    db = prisma;
    number ??= (await db.whatsappLogin.findUnique({ where: { business_name: { business, name: "linked" } } }))?.value ?? "";
  }

  return {
    /** Sends one message and waits until WhatsApp has taken it. */
    async send(prisma: PrismaClient, phone: string, name: string, text: string) {
      await prepare(prisma);
      await inTurn(() => deliver(phone, name, text));
    },
    /** The connection. Kept out of the database's queue, since WhatsApp can be slow. */
    async connection(route: string, prisma: PrismaClient, owner: boolean): Promise<WhatsappStatus> {
      await prepare(prisma);
      // Whoever scans the code decides which number sends, so only the owner gets it
      if (route === "GET ") return owner ? current() : { ...current(), qr: "" };
      if (route !== "POST /connect" && route !== "POST /disconnect") throw new Refused(404, "Not found.");
      if (!owner) throw new Refused(403, "Only the owner can connect or disconnect WhatsApp.");
      if (route === "POST /connect") void start();
      else await disconnect();
      return current();
    },
  };
}

export const OFFICES = { trading: office("trading", "Trader", "in Settings"), transport: office("transport", "Transport", "on the WhatsApp page") };

/** The parts of the API under /trading/whatsapp. */
export async function tradingWhatsapp(route: string, body: Record<string, unknown>, prisma: PrismaClient, owner: boolean): Promise<WhatsappStatus | { id: number }> {
  if (route !== "POST /send" && route !== "POST /opened") return OFFICES.trading.connection(route, prisma, owner);
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > MAX_MESSAGE) throw new Refused(400, `Write a message of up to ${MAX_MESSAGE} letters.`);
  const contact = await prisma.tradeContact.findUnique({ where: { id: Number(body.contactId) || 0 } });
  if (!contact) throw new Refused(404, "This record was not found. It may have been deleted.");
  if (route === "POST /send") await OFFICES.trading.send(prisma, contact.phone, contact.name, text);
  return { id: contact.id };
}
