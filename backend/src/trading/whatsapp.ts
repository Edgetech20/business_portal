import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { Client } from "whatsapp-web.js";
import { MAX_MESSAGE, type WhatsappStatus } from "../../../modules/trading/whatsapp/status.ts";
import type { PrismaClient } from "../../generated/client.ts";
import { Refused } from "../http.ts";

// The linked login. Anyone with this folder can use the WhatsApp account, so keep it out of backups that leave the office.
const FOLDER = process.env.WHATSAPP_DIR ?? resolve(import.meta.dirname, "../../whatsapp");
const OFF: WhatsappStatus = { state: "off", qr: "", phone: "", problem: "" };
let status = OFF;
let client: Client | undefined;

/** Opens WhatsApp Web in a hidden Chrome. Nothing is ever sent from here by itself. */
async function start() {
  if (status.state !== "off") return;
  status = { ...OFF, state: "starting" };
  try {
    // Loaded when first needed, as it is large and most requests never use it
    const [{ default: library }, { default: qrcode }] = await Promise.all([import("whatsapp-web.js"), import("qrcode")]);
    const mine = new library.Client({
      authStrategy: new library.LocalAuth({ dataPath: FOLDER }),
      webVersionCache: { type: "local", path: resolve(FOLDER, "cache") },
      // The pipe closes with this server, and Chrome with it
      puppeteer: { headless: true, pipe: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }) },
    });
    client = mine;
    const stopped = async (problem: string) => {
      if (client !== mine) return;
      client = undefined;
      status = { ...OFF, problem };
      await mine.destroy().catch(() => {});
    };
    mine.on("qr", async (code: string) => {
      const qr = await qrcode.toDataURL(code, { margin: 1, width: 264 });
      if (client === mine && status.state !== "ready") status = { ...OFF, state: "scan", qr };
    });
    mine.on("authenticated", () => { if (client === mine) status = { ...OFF, state: "starting" }; });
    mine.on("ready", () => { if (client === mine) status = { ...OFF, state: "ready", phone: mine.info.wid.user }; });
    mine.on("auth_failure", () => void stopped("WhatsApp did not accept the login. Connect again."));
    mine.on("disconnected", () => void stopped("WhatsApp was disconnected. Connect again."));
    mine.initialize().catch((error) => {
      if (client !== mine) return; // stopped while it was opening
      console.error(error);
      void stopped("WhatsApp could not be opened. Check that Google Chrome is installed on the server, then try again.");
    });
  } catch (error) {
    console.error(error);
    client = undefined;
    status = { ...OFF, problem: "WhatsApp could not be opened on the server." };
  }
}

async function stop() {
  const old = client;
  client = undefined;
  status = OFF;
  // Logging out also removes this computer from Linked devices on the phone
  await old?.logout().catch(() => {});
  await old?.destroy().catch(() => {});
}

/** The parts of the API under /trading/whatsapp. Kept out of the database's queue, since WhatsApp can be slow. */
export async function whatsapp(route: string, body: Record<string, unknown>, prisma: PrismaClient): Promise<WhatsappStatus | { id: number }> {
  if (route === "GET ") {
    // Linked before the server last restarted
    if (status.state === "off" && !status.problem && existsSync(resolve(FOLDER, "session"))) void start();
    return status;
  }
  if (route === "POST /connect") {
    void start();
    return status;
  }
  if (route === "POST /disconnect") {
    await stop();
    return status;
  }
  if (route !== "POST /send") throw new Refused(404, "Not found.");

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > MAX_MESSAGE) throw new Refused(400, `Write a message of up to ${MAX_MESSAGE} letters.`);
  const contact = await prisma.tradeContact.findUnique({ where: { id: Number(body.contactId) || 0 } });
  if (!contact) throw new Refused(404, "This record was not found. It may have been deleted.");
  if (status.state !== "ready" || !client) throw new Refused(409, "WhatsApp is not connected. Connect it in Settings first.");
  try {
    const chat = await client.getNumberId(`91${contact.phone}`);
    if (!chat) throw new Refused(409, `${contact.name}'s number is not on WhatsApp.`);
    await client.sendMessage(chat._serialized, text);
  } catch (error) {
    if (error instanceof Refused) throw error;
    console.error(error);
    throw new Refused(502, "WhatsApp did not send this message. Check the phone's connection and try again.");
  }
  return { id: contact.id };
}
