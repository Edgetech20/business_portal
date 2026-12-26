import { resolve } from "node:path";
import { defineConfig } from "prisma/config";

const here = import.meta.dirname;
// Already set when started by scripts/run.mjs or a test
if (!process.env.DATABASE_URL) process.loadEnvFile(resolve(here, ".env"));

export default defineConfig({
  schema: resolve(here, "prisma/schema.prisma"),
  migrations: { path: resolve(here, "prisma/migrations") },
  datasource: { url: process.env.DATABASE_URL! },
});
