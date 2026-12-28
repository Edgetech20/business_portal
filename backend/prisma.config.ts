import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "prisma/config";

const here = import.meta.dirname;
const file = resolve(here, ".env");
// Already set when started by scripts/run.mjs, a test or the web hosting. The hosting has no .env file, and the public website no database at all
if (!process.env.DATABASE_URL && existsSync(file)) process.loadEnvFile(file);

export default defineConfig({
  schema: resolve(here, "prisma/schema.prisma"),
  migrations: { path: resolve(here, "prisma/migrations") },
  // Making the client needs no database, only the migrations do
  ...(process.env.DATABASE_URL && { datasource: { url: process.env.DATABASE_URL } }),
});
