import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { hash } from "./account/passwords.ts";
import { note, reason } from "./logs.ts";
import { database } from "./running.ts";
import { FILES } from "./transport/files.ts";

/** Runs once when the program starts, as web hosting has no command line to do these by hand. */
export async function start() {
  const db = database();
  if (!db) return console.warn("DATABASE_URL is not set, so only the website works here, not the portal.");
  console.log(`Uploaded documents are kept in ${FILES}`);
  try {
    // Brings the tables up to date. Prisma is only started when there is something to do
    const folders = await readdir(resolve(process.cwd(), "backend/prisma/migrations"), { withFileTypes: true });
    const done = await db.$queryRaw<{ name: string }[]>`SELECT migration_name AS name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`.catch(() => []);
    if (folders.some((folder) => folder.isDirectory() && !done.some(({ name }) => name === folder.name))) {
      const { stdout } = await promisify(execFile)(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "backend/prisma.config.ts"], { cwd: process.cwd() });
      console.log(stdout);
    }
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
