// Starts the portal and website: `node scripts/run.mjs dev` or `start`. Extra options go to Next.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const cwd = resolve(import.meta.dirname, "..");
process.chdir(cwd);
const [mode = "dev", ...options] = process.argv.slice(2);
if (existsSync("backend/.env")) process.loadEnvFile("backend/.env");
if (process.env.DATABASE_URL) {
  // Creates the database the first time, and brings its tables up to date
  const update = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "backend/prisma.config.ts"], { encoding: "utf8" });
  if (update.status) {
    const output = `${update.stdout}${update.stderr}`;
    console.error(output.includes("P1001") ? "MySQL is not running. Start MySQL in the XAMPP Control Panel, then run this again." : output);
    process.exit(1);
  }
} else if (mode === "dev") {
  console.error("backend/.env is missing. Copy backend/.env.example to backend/.env first.");
  process.exit(1);
}

// In this same process, as web hosting allows only a few
const next = resolve("node_modules/next/dist/bin/next");
process.argv.splice(1, Infinity, next, mode, ...options);
await import(pathToFileURL(next).href);
