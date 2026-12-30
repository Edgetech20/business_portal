import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import type { PrismaClient } from "../generated/client.ts";
import { hash } from "./account/passwords.ts";
import { note, reason } from "./logs.ts";
import { database } from "./running.ts";
import { FILES } from "./transport/files.ts";

const MIGRATIONS = resolve(process.cwd(), "backend/prisma/migrations");

/**
 * Brings the tables up to date over the app's own connection, as Prisma's program hangs on Hostinger. It keeps the same record as Prisma.
 * ponytail: splits the SQL at each line that ends in ";", so a migration cannot have one inside a text at the end of a line.
 */
export async function updateTables(db: PrismaClient) {
  const names = (await readdir(MIGRATIONS, { withFileTypes: true })).filter((one) => one.isDirectory()).map(({ name }) => name).sort();
  const rows = await db.$queryRaw<{ name: string; done: unknown }[]>`SELECT migration_name AS name, finished_at AS done FROM _prisma_migrations WHERE rolled_back_at IS NULL`.catch(() => null);
  if (!rows?.length) {
    // An empty database, as at the first start
    const { stdout } = await promisify(execFile)(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "backend/prisma.config.ts"], { cwd: process.cwd() });
    return console.log(stdout);
  }
  for (const name of names) {
    const known = rows.find((row) => row.name === name);
    if (known?.done) continue;
    if (known) throw new Error(`The update ${name} started and did not finish. Check the tables by hand before anything else.`);
    const sql = await readFile(resolve(MIGRATIONS, name, "migration.sql"), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    // The id is always the same, so two copies of the app cannot both run it
    const id = checksum.slice(0, 36);
    await db.$executeRaw`INSERT INTO _prisma_migrations (id, checksum, migration_name) VALUES (${id}, ${checksum}, ${name})`;
    for (const statement of sql.replace(/^--.*$/gm, "").split(/;\s*$/m)) if (statement.trim()) await db.$executeRawUnsafe(statement);
    await db.$executeRaw`UPDATE _prisma_migrations SET finished_at = NOW(3), applied_steps_count = 1 WHERE id = ${id}`;
    console.log(`The tables are updated: ${name}`);
  }
}

/** Runs once when the program starts, as web hosting has no command line to do these by hand. */
export async function start() {
  const db = database();
  if (!db) return console.warn("DATABASE_URL is not set, so only the website works here, not the portal.");
  console.log(`Uploaded documents are kept in ${FILES}`);
  try {
    await updateTables(db);
    // The first owner has no password until this gives one. It never replaces a password
    const first = process.env.FIRST_PASSWORD;
    if (!first) return;
    if (first.length < 12) return console.warn("FIRST_PASSWORD needs at least 12 characters, so it was not used.");
    const { count } = await db.user.updateMany({ where: { role: "SUPER_ADMIN", active: true, password: "" }, data: { password: await hash(first) } });
    console.log(count ? "The owner can log in with FIRST_PASSWORD. Change it on My Profile, then remove it from the settings." : "FIRST_PASSWORD is not needed any more. Remove it from the settings.");
  } catch (error) {
    console.error("The database could not be made ready:", error);
  }
}

export async function logPageError(error: unknown, page: string) {
  const db = database();
  if (db) await note(db, { kind: "error", title: "A page could not be shown", record: page, details: [["Page", "", page], ["Problem", "", reason(error)]] });
}
