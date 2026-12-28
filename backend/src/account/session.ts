import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { ROLES, type Role, type User } from "../../../modules/account/user.ts";
import type { PrismaClient } from "../../generated/client.ts";
import { Refused } from "../http.ts";
import { note, type Entry } from "../logs.ts";
import { matches } from "./passwords.ts";

const COOKIE = "joy_guru_session";
const HOURS = 12;
const TRIES = 5;
const WAIT = 15 * 60 * 1000;

/** Only this hash is saved, so a copy of the database cannot be used to log in. */
const sealed = (token: string) => createHash("sha256").update(token).digest("hex");
type Asker = NonNullable<Entry["request"]>;
const readToken = (request: Asker) => request.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`))?.[1];

/** Scripts cannot read it, and other websites cannot send it. */
function cookie(request: Asker, token: string, seconds: number) {
  const secure = request.headers["x-forwarded-proto"]?.toString().startsWith("https") ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure}`;
}

export type Person = { id: number; name: string; role: Role; session: string };

/** The person logged in on this browser. Refuses everyone else. */
export async function whoIs(prisma: PrismaClient, request: Asker): Promise<Person> {
  const token = readToken(request);
  const session = token && (await prisma.session.findUnique({ where: { id: sealed(token) }, include: { user: { select: { id: true, name: true, role: true, active: true } } } }));
  if (!session || session.expiresAt <= new Date() || !session.user.active) throw new Refused(401, "Log in to continue.");
  return { id: session.user.id, name: session.user.name, role: session.user.role as Role, session: session.id };
}

// ponytail: counted in memory, so a restart clears it. Move it to a table if the backend ever runs as several processes.
const wrong = new Map<string, { count: number; until: number }>();
let unknownNoted = 0;

/** Returns the page to open and the cookie to set. */
export async function logIn(prisma: PrismaClient, request: IncomingMessage, form: Record<string, string>) {
  const typed = (form.identifier ?? "").trim().toLowerCase();
  const user = typed ? await prisma.user.findFirst({ where: { OR: [{ username: typed }, { email: typed }] } }) : null;

  const now = Date.now();
  for (const [key, { until }] of wrong) if (until <= now) wrong.delete(key);
  const key = user ? `id ${user.id}` : `typed ${typed}`;
  const tries = wrong.get(key) ?? { count: 0, until: now + WAIT };
  if (tries.count >= TRIES) throw new Refused(429, `Too many wrong attempts. Try again in ${Math.ceil((tries.until - now) / 60000)} minutes.`);
  // Counted before the check, so many attempts sent at once do not get through
  tries.count++;
  wrong.set(key, tries);
  const right = await matches(form.password ?? "", user?.password);
  if (!user || !right || !user.active) {
    // What was typed is not kept, as people type passwords there by mistake. Unknown names once a minute, so nobody can fill the log
    if (user || now - unknownNoted > 60_000) {
      if (!user) unknownNoted = now;
      const title = !user ? "Login failed, no such user" : !right ? (tries.count >= TRIES ? "Login failed, locked for 15 minutes" : "Login failed, wrong password") : "Login refused, user is inactive";
      await note(prisma, { kind: "login", area: "Account", user: user ?? undefined, title, record: user?.username, request });
    }
    throw new Refused(401, "Those login details are not correct. Check them and try again.");
  }
  wrong.delete(key);

  const token = randomBytes(32).toString("hex");
  await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  await prisma.session.create({ data: { id: sealed(token), userId: user.id, expiresAt: new Date(now + HOURS * 3600 * 1000) } });
  await note(prisma, { kind: "login", area: "Account", user, title: "Logged in", record: user.username, request });
  return { home: ROLES[user.role as User["role"]].home, cookie: cookie(request, token, HOURS * 3600) };
}

export async function logOut(prisma: PrismaClient, request: Asker) {
  const token = readToken(request);
  const session = token && (await prisma.session.findUnique({ where: { id: sealed(token) }, include: { user: { select: { id: true, name: true, username: true } } } }));
  if (session) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    await note(prisma, { kind: "login", area: "Account", user: session.user, title: "Logged out", record: session.user.username, request });
  }
  return cookie(request, "", 0);
}
