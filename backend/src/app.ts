import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { resolve } from "node:path";
import type { Lists } from "../../modules/transport/lists.ts";
import { canOpen, visibleTo, type User } from "../../modules/account/user.ts";
import type { Prisma, PrismaClient } from "../generated/client.ts";
import { logIn, logOut, whoIs, type Person } from "./account/session.ts";
import { account, readAccount } from "./account/users.ts";
import { Refused, type Reply, type Routes } from "./http.ts";
import { addLog, note, readLogs, reason, type Entry } from "./logs.ts";
import { compare, savedAt, TITLES } from "../../modules/logs/log.ts";
import { bookings } from "./transport/bookings.ts";
import { contacts } from "./transport/contacts.ts";
import { FILES } from "./transport/files.ts";
import { readLists } from "./transport/lists.ts";
import { money } from "./transport/money.ts";
import { FROM_WEBSITE, requests } from "./transport/requests.ts";
import { findRoute } from "./transport/roads.ts";
import { readTrading } from "./trading/lists.ts";
import { trading } from "./trading/trading.ts";
import { invoiceFor } from "./trading/invoice-pdf.ts";
import { createOutbox } from "./whatsapp/outbox.ts";
import * as transportMessages from "../../modules/transport/whatsapp/message.ts";
import * as tradingMessages from "../../modules/trading/whatsapp/message.ts";
import type { Lists as TradeLists } from "../../modules/trading/lists.ts";
import { OFFICES } from "./whatsapp/whatsapp.ts";
import { readContent, readImage, readSite, website } from "./website/website.ts";

/** One part of the API: what it sends when asked, and the changes it takes. */
type Part = { read: (db: Prisma.TransactionClient, id: number) => Promise<unknown>; run: (route: string, call: Omit<Parameters<Routes[string]>[0], "lists">, id: number) => Promise<{ reply: Reply; before: object; after: object }> | undefined };
/** Reads everything again after a change, for the log to compare. ponytail: twice the reading. Compare only the records changed when it gets slow. */
const part = <Records extends object>(read: (db: Prisma.TransactionClient, id: number) => Promise<Records>, routes: Routes<Records>): Part => ({
  read,
  run: (route, call, id) => (Object.hasOwn(routes, route) ? read(call.db, id).then(async (before) => {
    const reply = await routes[route]({ ...call, lists: before });
    return { reply, before, after: "errors" in reply ? before : await read(call.db, id) };
  }) : undefined),
});
const PARTS: Record<string, Part> = {
  transport: part(readLists, { ...contacts, ...bookings, ...money, ...requests }),
  trading: part(readTrading, trading),
  website: part(readContent, website),
  account: { ...part(readAccount, account), read: async (db, id) => visibleTo(await readAccount(db, id)) },
};
const AREAS: Record<string, string> = { transport: "Transport", trading: "Trader", account: "Account", website: "Website" };
const MAX_BODY = 15 * 1024 * 1024; // a 10 MB file as base64
const MAX_TEXT = 500;
/** Texts that hold formatting. */
const LONG = ["terms", "message"];
const MAX_LONG = 10_000;

/** What the database refused, in words a person can act on. */
const DATABASE: Record<string, [number, string]> = {
  P2000: [400, "One of the entries is too long."],
  P2002: [409, "A record with these details already exists."],
  P2003: [409, "This record is used elsewhere, so it cannot be changed or deleted."],
  P2020: [400, "One of the numbers is too large."],
  P2025: [404, "This record was not found. It may have been deleted."],
};

/** The text values in the body. */
function readForm(body: Record<string, unknown>) {
  const form: Record<string, string> = {};
  for (const [key, value] of Object.entries(body)) {
    if (typeof value !== "string" || key === "data") continue;
    if (value.length > (LONG.includes(key) ? MAX_LONG : MAX_TEXT)) throw new Refused(400, "One of the entries is too long.");
    form[key] = value;
  }
  return form;
}

async function readBody(request: IncomingMessage, limit = MAX_BODY): Promise<Record<string, unknown>> {
  // Other websites cannot send this type without permission, so they cannot post here through someone's browser
  if (!request.headers["content-type"]?.startsWith("application/json")) throw new Refused(415, "Send JSON.");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Refused(413, "This is too large to send.");
    chunks.push(chunk);
  }
  if (!request.headers["content-type"]?.startsWith("application/json")) throw new Refused(415, "Send JSON.");
  if (!size) return {};
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {}
  throw new Refused(400, "The request could not be read.");
}

/** An error that is already in the system log. */
class Logged extends Error {
  constructor(cause: unknown) {
    super("", { cause });
  }
}

export function createApp(prisma: PrismaClient) {
  const outboxes = {
    transport: createOutbox<Lists>(prisma, { business: "transport", area: AREAS.transport, deliver: OFFICES.transport.send, readLists, ...transportMessages }),
    trading: createOutbox<TradeLists>(prisma, { business: "trading", area: AREAS.trading, deliver: OFFICES.trading.send, attach: invoiceFor, readLists: readTrading, ...tradingMessages }),
  };
  const isBusiness = (name: string): name is keyof typeof outboxes => Object.hasOwn(outboxes, name);
  // ponytail: starts with the first request to the portal after a restart. Reminders allow a few days for that.
  if (prisma) setInterval(() => Object.values(outboxes).forEach(({ tick }) => void tick()), 5 * 60_000).unref();
  // ponytail: one change at a time, so checks such as "how much is left to pay" cannot race. Needs a database lock if this ever runs as several processes.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <Result>(work: () => Promise<Result>) => {
    const result = last.then(work);
    last = result.catch(() => {});
    return result;
  };

  async function change(name: string, method: string, path: string, request: IncomingMessage, person: Person): Promise<Reply> {
    const route = `${method} ${path.replace(/\/\d+(?=\/|$)/g, "/:id")}`;
    const body = await readBody(request);
    const form = readForm(body);
    const ids = [...path.matchAll(/\/(\d+)(?=\/|$)/g)].map(([, id]) => Number(id));
    const reply = await inTurn(() => prisma.$transaction(async (db): Promise<Reply> => {
      const done = await PARTS[name].run(route, { ids, body, form, db, session: person.session }, person.id);
      if (!done) throw new Refused(404, "Not found.");
      const { reply, before, after } = done;
      if ("errors" in reply) return reply;
      if (name === "transport") await outboxes.transport.queue(db, before as Lists, after as Lists);
      if (name === "trading") await outboxes.trading.queue(db, before as TradeLists, after as TradeLists);
      const { record, details } = reply.log ?? compare(name, before as Record<string, unknown>, after as Record<string, unknown>);
      // Only that it changed, never the password
      if (name === "account" && method === "PUT" && form.password) details.push(["Password", "", "Changed"]);
      else if (!details.length && method === "PUT") details.push(["Saved", "", "Nothing was different"]);
      await addLog(db, { kind: "change", area: AREAS[name], user: person, title: TITLES[name][route] ?? route, record: record || savedAt(name, path, reply.id, after as Record<string, unknown>), details, request });
      return { id: reply.id };
    }, { timeout: 15000 }));
    if (isBusiness(name)) void outboxes[name].flush(); // not waited for, since WhatsApp can be slow
    return reply;
  }

  /** Shows or changes a business's WhatsApp connection, and logs the changes. */
  async function connection(name: keyof typeof OFFICES, path: string, request: IncomingMessage, person: Person) {
    if (request.method !== "GET") await readBody(request, 1000); // refuses other websites
    const entry = { area: AREAS[name], user: person, request };
    try {
      const reply = await OFFICES[name].connection(`${request.method} ${path}`, prisma, person.role === "SUPER_ADMIN");
      if (request.method !== "GET") await note(prisma, { ...entry, kind: "whatsapp", title: path === "/connect" ? "WhatsApp connection started" : "WhatsApp disconnected" });
      return reply;
    } catch (error) {
      if (request.method === "GET") throw error;
      await note(prisma, { ...entry, kind: "error", title: "WhatsApp request failed", details: [["Problem", "", reason(error)]] });
      throw new Logged(error);
    }
  }

  return createServer(async (request, response) => {
    let entry: Omit<Entry, "kind" | "title"> = { request };
    const send = (status: number, reply: unknown) => response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(reply));
    try {
      const { pathname, searchParams } = new URL(request.url ?? "/", "http://localhost");
      const [, name, path] = pathname.match(/^\/api\/([a-z]+)(\/.*)?$/) ?? [];
      if (name === "session" && !path && request.method === "POST") {
        const { home, cookie } = await logIn(prisma, request, readForm(await readBody(request, 10_000)));
        response.setHeader("set-cookie", cookie);
        return send(200, { home });
      }
      if (name === "session" && !path && request.method === "DELETE") {
        response.setHeader("set-cookie", await logOut(prisma, request));
        return send(200, {});
      }
      // Open to everyone: the website's load planner uses it too
      if (name === "route" && !path && request.method === "GET") return send(200, { route: findRoute(searchParams.get("from") ?? "", searchParams.get("to") ?? "") });
      // What someone sends from the website
      if (name === "request" && request.method === "POST" && path && Object.hasOwn(FROM_WEBSITE, path)) {
        const reply = await FROM_WEBSITE[path](prisma, readForm(await readBody(request, 5000)), request);
        return send("errors" in reply ? 422 : 200, reply);
      }
      // The website itself, for anyone. The public site has no database and reads it from here
      if (name === "site" && !path && request.method === "GET") return send(200, await readSite(prisma));
      const picture = name === "site" && request.method === "GET" && path?.match(/^\/picture\/(\d{1,9})$/);
      if (picture) {
        const { bytes, type } = await readImage(prisma, Number(picture[1]));
        // A picture never changes, a new one gets a new address
        response.writeHead(200, { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "public, max-age=31536000, immutable" });
        return response.end(bytes);
      }
      const person = await whoIs(prisma, request);
      entry = { request, user: person, area: AREAS[name ?? ""] };
      if (name === "logs" && !path && request.method === "GET") {
        if (person.role !== "SUPER_ADMIN") throw new Refused(403, "Only the owner can open the system logs.");
        return send(200, await readLogs(prisma, searchParams.get("from") ?? "", searchParams.get("to") ?? ""));
      }
      if (!name || !Object.hasOwn(PARTS, name)) throw new Refused(404, "Not found.");
      const business = ({ transport: "Transport", trading: "Trader" } as const)[name];
      if (business && !canOpen(person as Pick<User, "role"> as User, business)) throw new Refused(403, `Your role cannot open ${business}.`);
      if (isBusiness(name) && path === "/messages" && request.method === "GET") return send(200, await outboxes[name].read());
      if (isBusiness(name) && path?.match(/^\/whatsapp(\/|$)/)) return send(200, await connection(name, path.slice("/whatsapp".length), request, person));
      if (name === "website" && person.role !== "SUPER_ADMIN") throw new Refused(403, "Only the owner can change the website.");
      const found = PARTS[name];
      const file = name === "transport" && path?.match(/^\/documents\/(\d+)\/file$/);

      if (request.method === "GET" && !path) return send(200, await found.read(prisma, person.id));
      if (request.method === "GET" && file) {
        const document = await prisma.document.findUnique({ where: { id: Number(file[1]) } });
        const bytes = document?.fileType && (await readFile(resolve(FILES, String(document.id))).catch(() => null));
        if (!document || !bytes) throw new Refused(404, "This file was not found.");
        response.writeHead(200, { "content-type": document.fileType, "x-content-type-options": "nosniff", "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(document.file)}`, "cache-control": "no-store" });
        return response.end(bytes);
      }
      if (request.method === "GET") throw new Refused(404, "Not found.");
      const reply = await change(name, request.method ?? "", path ?? "", request, person);
      send("errors" in reply ? 422 : 200, reply);
    } catch (caught) {
      const error = caught instanceof Logged ? caught.cause : caught;
      const known = DATABASE[(error as { code?: string }).code ?? ""];
      // Mistakes in a form, old links and ended logins are not errors
      const status = error instanceof Refused ? error.status : known?.[0] ?? 500;
      if (caught === error && (status === 403 || status === 409 || status >= 500))
        await note(prisma, { ...entry, kind: "error", title: status >= 500 ? "Something went wrong" : "Request refused", record: error instanceof Refused ? error.message : known?.[1] ?? reason(error), details: [["Request", "", `${request.method} ${request.url?.split("?")[0]}`], ["Problem", "", error instanceof Refused ? error.message : reason(error)]] });
      if (error instanceof Refused) return send(error.status, { message: error.message });
      if (known) return send(known[0], { message: known[1] });
      console.error(error);
      send(500, { message: "Something went wrong, and nothing was saved. Try again." });
    }
  });
}
