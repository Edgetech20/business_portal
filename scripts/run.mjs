// Starts the frontend and the backend together: `node scripts/run.mjs dev` or `start`. Extra options go to Next.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const cwd = resolve(import.meta.dirname, "..");
const [mode = "dev", ...options] = process.argv.slice(2);
if (!existsSync(resolve(cwd, "backend/.env")) && !process.env.DATABASE_URL) {
  console.error("backend/.env is missing. Copy backend/.env.example to backend/.env first.");
  process.exit(1);
}
if (existsSync(resolve(cwd, "backend/.env"))) process.loadEnvFile(resolve(cwd, "backend/.env"));

// Creates the database the first time, and brings its tables up to date
const update = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "backend/prisma.config.ts"], { cwd, encoding: "utf8" });
if (update.status) {
  const output = `${update.stdout}${update.stderr}`;
  console.error(output.includes("P1001") ? "MySQL is not running. Start MySQL in the XAMPP Control Panel, then run this again." : output);
  process.exit(1);
}

// Only our own code is watched. Watching everything restarts the backend when WhatsApp is first loaded
const children = [
  [...(mode === "dev" ? ["--watch-path=backend/src", "--watch-path=modules"] : []), "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "backend/src/server.ts"],
  ["node_modules/next/dist/bin/next", mode, ...options],
].map((args) => spawn(process.execPath, args, { cwd, stdio: "inherit" }));

// When one stops, so does the other
const stop = (code) => {
  children.forEach((child) => child.kill());
  process.exit(code ?? 1);
};
children.forEach((child) => child.on("exit", stop));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
