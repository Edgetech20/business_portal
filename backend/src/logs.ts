import type { IncomingMessage } from "node:http";
import { MAX_LOGS, type Detail, type Kind, type Logs } from "../../modules/logs/log.ts";
import type { Prisma } from "../generated/client.ts";
import { toDate } from "./http.ts";

export type Entry = { kind: Kind; area?: string; user?: { id: number; name: string }; title: string; record?: string; details?: Detail[]; request?: Pick<IncomingMessage, "headers"> & { socket?: { remoteAddress?: string } } };

/** The last address is the one our own web server added. Anyone can make up the ones before it. */
const addressOf = (request: Entry["request"]) => (request?.headers["x-forwarded-for"]?.toString().split(",").at(-1)?.trim() || request?.socket?.remoteAddress || "").replace(/^::ffff:/, "").slice(0, 45);

/** Adds one entry. Inside a change's transaction, the change and its entry are saved together. */
export const addLog = (db: Prisma.TransactionClient, { kind, area = "System", user, title, record = "", details = [], request }: Entry) =>
  db.log.create({ data: { kind, area, userId: user?.id ?? null, who: user?.name ?? "", title, record: record.slice(0, 255), address: addressOf(request), details: JSON.stringify(details) } });

/** For what happened outside a change. A log that cannot be written never stops the work itself. */
export const note = async (db: Prisma.TransactionClient, entry: Entry) => {
  try {
    await addLog(db, entry);
  } catch (error) {
    console.error("This could not be written to the system log:", entry.title, error);
  }
};

/** What went wrong, without the lines of code Prisma puts before it. */
export const reason = (error: unknown) => (error instanceof Error ? error.message.trim().split("\n").at(-1)! : String(error)).slice(0, 400);

/** The newest entries of these days, in India time. */
export async function readLogs(db: Prisma.TransactionClient, from: string, to: string): Promise<Logs> {
  toDate(from); // refuses anything that is not a day
  toDate(to);
  const rows = await db.log.findMany({ where: { at: { gte: new Date(`${from}T00:00:00+05:30`), lte: new Date(`${to}T23:59:59.999+05:30`) } }, orderBy: { id: "desc" }, take: MAX_LOGS + 1, omit: { userId: true } });
  return { more: rows.length > MAX_LOGS, logs: rows.slice(0, MAX_LOGS).map((row) => ({ ...row, at: row.at.toISOString(), kind: row.kind as Kind, details: JSON.parse(row.details) as Detail[] })) };
}
