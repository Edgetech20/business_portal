import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { ROLES, type Role, type User } from "../../../modules/account/user.ts";
import type { PrismaClient } from "../../generated/client.ts";
import { Refused } from "../http.ts";
import { matches } from "./passwords.ts";

const COOKIE = "joy_guru_session";
const HOURS = 12;
const TRIES = 5;
const WAIT = 15 * 60 * 1000;

/** Only this hash is saved, so a copy of the database cannot be used to log in. */
const sealed = (token: string) => createHash("sha256").update(token).digest("hex");
type Asker = Pick<IncomingMessage, "headers">;
const readToken = (request: Asker) => request.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`))?.[1];

/** Scripts cannot read it, and other websites cannot send it. */
function cookie(request: Asker, token: string, seconds: number) {
  const secure = request.headers["x-forwarded-proto"]?.toString().startsWith("https") ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure}`;
}

export type Person = { id: number; role: Role; session: string };

/** The person logged in on this browser. Refuses everyone else. */
export async function whoIs(prisma: PrismaClient, request: Asker): Promise<Person> {
  const token = readToken(request);
  const session = token && (await prisma.session.findUnique({ where: { id: sealed(token) }, include: { user: { select: { id: true, role: true, active: true } } } }));
  if (!session || session.expiresAt <= new Date() || !session.user.active) throw new Refused(401, "Log in to continue.");
  return { id: session.user.id, role: session.user.role as Role, session: session.id };
}

// ponytail: counted in memory, so a restart clears it. Move it to a table if the backend ever runs as several processes.
const wrong = new Map<string, { count: number; until: number }>();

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
  if (!user || !right || !user.active) throw new Refused(401, "Those login details are not correct. Check them and try again.");
  wrong.delete(key);

  const token = randomBytes(32).toString("hex");
  await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  await prisma.session.create({ data: { id: sealed(token), userId: user.id, expiresAt: new Date(now + HOURS * 3600 * 1000) } });
  return { home: ROLES[user.role as User["role"]].home, cookie: cookie(request, token, HOURS * 3600) };
}

export async function logOut(prisma: PrismaClient, request: Asker) {
  const token = readToken(request);
  if (token) await prisma.session.deleteMany({ where: { id: sealed(token) } });
  return cookie(request, "", 0);
}
