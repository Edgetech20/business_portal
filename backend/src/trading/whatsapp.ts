import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Client } from "whatsapp-web.js";
import { MAX_MESSAGE, type WhatsappStatus } from "../../../modules/trading/whatsapp/status.ts";
import type { PrismaClient } from "../../generated/client.ts";
import { Refused } from "../http.ts";

// The linked login. Anyone with this folder can use the WhatsApp account, so keep it out of backups that leave the office.
const FOLDER = process.env.WHATSAPP_DIR ?? resolve(import.meta.dirname, "../../whatsapp");
// Holds the linked number. Chrome makes its own folder before anyone scans, so that folder proves nothing.
const LINKED = resolve(FOLDER, "linked");
const OFF: WhatsappStatus = { state: "off", qr: "", phone: "", problem: "" };
/** Changed only by the tests. */
export const tools = {
  // Loaded when first needed, as it is large and most requests never use it
  load: async () => (await import("whatsapp-web.js")).default as Pick<typeof import("whatsapp-web.js"), "Client" | "LocalAuth">,
  idle: 3 * 60_000,
};
let status = OFF;
let client: Client | undefined;
let closing: Promise<unknown> = Promise.resolve();
let timer: NodeJS.Timeout | undefined;
let sending = 0;

const linked = () => (existsSync(LINKED) ? readFileSync(LINKED, "utf8") : "");
const unlink = () => rmSync(LINKED, { force: true });
/** What the screens see. "idle" is linked with Chrome closed, to save the server's memory. */
const current = (): WhatsappStatus => (status.state === "off" && !status.problem && linked() ? { ...OFF, state: "idle", phone: linked() } : status);

/** Closes Chrome and keeps the link. */
function close(problem = "") {
  const old = client;
  client = undefined;
  clearTimeout(timer);
  status = { ...OFF, problem };
  if (old) closing = old.destroy().catch(() => {});
}

/** Closes Chrome once nothing has been sent for a while. */
function rest() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (sending) return rest();
    close(status.state === "scan" ? "The code was not scanned in time. Connect again." : status.state === "starting" ? "WhatsApp took too long to open. Try again." : "");
  }, tools.idle);
  timer.unref();
}

/** Opens WhatsApp Web in a hidden Chrome. Nothing is ever sent from here by itself. */
async function start() {
  if (status.state !== "off") return;
  const opening: WhatsappStatus = { ...OFF, state: "starting" };
  status = opening;
  rest();
  try {
    await closing; // two Chromes cannot share the folder
    const [library, { default: qrcode }] = await Promise.all([tools.load(), import("qrcode")]);
    if (status !== opening) return; // stopped while it was loading
    const mine = new library.Client({
      authStrategy: new library.LocalAuth({ dataPath: FOLDER }),
      webVersionCache: { type: "local", path: resolve(FOLDER, "cache") },
      // The pipe closes with this server, and Chrome with it
      puppeteer: { headless: true, pipe: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }) },
    });
    client = mine;
    const lost = (problem: string) => {
      if (client !== mine) return;
      unlink();
      close(problem);
    };
    mine.on("qr", async (code: string) => {
      const qr = await qrcode.toDataURL(code, { margin: 1, width: 264 });
      if (client !== mine || status.state === "ready") return;
      unlink(); // a code means the old link is gone
      status = { ...OFF, state: "scan", qr };
    });
    mine.on("authenticated", () => {
      if (client !== mine || status.state === "ready") return;
      status = { ...OFF, state: "starting" };
      rest();
    });
    mine.on("ready", () => {
      if (client !== mine) return;
      const phone = mine.info.wid.user;
      writeFileSync(LINKED, phone);
      status = { ...OFF, state: "ready", phone };
      rest();
    });
    mine.on("auth_failure", () => lost("WhatsApp did not accept the login. Connect again."));
    mine.on("disconnected", () => lost("WhatsApp was disconnected. Connect again."));
    mine.initialize().catch((error) => {
      if (client !== mine) return; // stopped while it was opening
      console.error(error);
      close("WhatsApp could not be opened. Check that Google Chrome is installed on the server, then try again.");
    });
  } catch (error) {
    console.error(error);
    close("WhatsApp could not be opened on the server.");
  }
}

/** Opens the linked WhatsApp if it is closed, and waits for it. Shorter than proxyTimeout in next.config.ts. */
async function open(): Promise<Client | undefined> {
  if (status.state === "off" && linked()) void start();
  for (const end = Date.now() + 90_000; status.state === "starting" && Date.now() < end; ) await new Promise((done) => setTimeout(done, 200));
  return status.state === "ready" ? client : undefined;
}

async function disconnect() {
  if (status.state === "starting" || status.state === "scan") return close();
  if (!linked()) return close();
  // Logging out also removes this computer from Linked devices on the phone, and needs WhatsApp open
  const old = await open();
  if (!old) throw new Refused(502, "WhatsApp could not be opened to disconnect it. Try again, or remove it from Linked devices on the phone.");
  client = undefined;
  clearTimeout(timer);
  status = OFF;
  unlink();
  closing = old.logout().catch(() => {}).then(() => old.destroy()).catch(() => {});
  await closing;
}

/** The parts of the API under /trading/whatsapp. Kept out of the database's queue, since WhatsApp can be slow. */
export async function whatsapp(route: string, body: Record<string, unknown>, prisma: PrismaClient): Promise<WhatsappStatus | { id: number }> {
  if (route === "GET ") return current();
  if (route === "POST /connect") {
    void start();
    return current();
  }
  if (route === "POST /disconnect") {
    await disconnect();
    return current();
  }
  if (route !== "POST /send") throw new Refused(404, "Not found.");

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > MAX_MESSAGE) throw new Refused(400, `Write a message of up to ${MAX_MESSAGE} letters.`);
  const contact = await prisma.tradeContact.findUnique({ where: { id: Number(body.contactId) || 0 } });
  if (!contact) throw new Refused(404, "This record was not found. It may have been deleted.");
  sending++;
  try {
    const whatsappClient = await open();
    if (!whatsappClient) throw new Refused(409, status.problem || (linked() ? "WhatsApp is still opening. Try again in a minute." : "WhatsApp is not connected. Connect it in Settings first."));
    const chat = await whatsappClient.getNumberId(`91${contact.phone}`);
    if (!chat) throw new Refused(409, `${contact.name}'s number is not on WhatsApp.`);
    await whatsappClient.sendMessage(chat._serialized, text);
  } catch (error) {
    if (error instanceof Refused) throw error;
    console.error(error);
    throw new Refused(502, "WhatsApp did not send this message. Check the phone's connection and try again.");
  } finally {
    sending--;
    if (client) rest();
  }
  return { id: contact.id };
}
