import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { resolve } from "node:path";
import { canOpen, visibleTo, type User } from "../../modules/account/user.ts";
import type { Prisma, PrismaClient } from "../generated/client.ts";
import { logIn, logOut, whoIs, type Person } from "./account/session.ts";
import { account, readAccount } from "./account/users.ts";
import { Refused, type Reply, type Routes } from "./http.ts";
import { bookings } from "./transport/bookings.ts";
import { contacts } from "./transport/contacts.ts";
import { FILES } from "./transport/files.ts";
import { readLists } from "./transport/lists.ts";
import { money } from "./transport/money.ts";
import { findRoute } from "./transport/roads.ts";
import { readTrading } from "./trading/lists.ts";
import { trading } from "./trading/trading.ts";
import { whatsapp } from "./trading/whatsapp.ts";

/** One part of the API: what it sends when asked, and the changes it takes. */
type Part = { read: (db: Prisma.TransactionClient, id: number) => Promise<unknown>; run: (route: string, call: Omit<Parameters<Routes[string]>[0], "lists">, id: number) => Promise<Reply> | undefined };
const part = <Records>(read: (db: Prisma.TransactionClient, id: number) => Promise<Records>, routes: Routes<Records>): Part => ({
  read,
  run: (route, call, id) => (Object.hasOwn(routes, route) ? read(call.db, id).then((lists) => routes[route]({ ...call, lists })) : undefined),
});
const PARTS: Record<string, Part> = {
  transport: part(readLists, { ...contacts, ...bookings, ...money }),
  trading: part(readTrading, trading),
  account: { ...part(readAccount, account), read: async (db, id) => visibleTo(await readAccount(db, id)) },
};
const MAX_BODY = 15 * 1024 * 1024; // a 10 MB file as base64
const MAX_TEXT = 500;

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
    if (value.length > MAX_TEXT) throw new Refused(400, "One of the entries is too long.");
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

export function createApp(prisma: PrismaClient) {
  // ponytail: one change at a time, so checks such as "how much is left to pay" cannot race. Needs a database lock if this ever runs as several processes.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <Result>(work: () => Promise<Result>) => {
    const result = last.then(work);
    last = result.catch(() => {});
    return result;
  };

  async function change({ run }: Part, method: string, path: string, request: IncomingMessage, { id, session }: Person): Promise<Reply> {
    const route = `${method} ${path.replace(/\/\d+(?=\/|$)/g, "/:id")}`;
    const body = await readBody(request);
    const form = readForm(body);
    const ids = [...path.matchAll(/\/(\d+)(?=\/|$)/g)].map(([, id]) => Number(id));
    return inTurn(() => prisma.$transaction(async (db) => {
      const reply = run(route, { ids, body, form, db, session }, id);
      if (!reply) throw new Refused(404, "Not found.");
      return reply;
    }, { timeout: 15000 }));
  }

  return createServer(async (request, response) => {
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
      const person = await whoIs(prisma, request);
      if (!name || !Object.hasOwn(PARTS, name)) throw new Refused(404, "Not found.");
      const business = ({ transport: "Transport", trading: "Trading" } as const)[name];
      if (business && !canOpen(person as Pick<User, "role"> as User, business)) throw new Refused(403, `Your role cannot open ${business}.`);
      if (name === "trading" && path?.match(/^\/whatsapp(\/|$)/)) return send(200, await whatsapp(`${request.method} ${path.slice("/whatsapp".length)}`, request.method === "GET" ? {} : await readBody(request, 20_000), prisma, person.role === "SUPER_ADMIN"));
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
      const reply = await change(found, request.method ?? "", path ?? "", request, person);
      send("errors" in reply ? 422 : 200, reply);
    } catch (error) {
      if (error instanceof Refused) return send(error.status, { message: error.message });
      const known = DATABASE[(error as { code?: string }).code ?? ""];
      if (known) return send(known[0], { message: known[1] });
      console.error(error);
      send(500, { message: "Something went wrong, and nothing was saved. Try again." });
    }
  });
}
