import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/client.ts";

export function connect(address = process.env.DATABASE_URL) {
  if (!address) throw new Error("DATABASE_URL is missing. Copy backend/.env.example to backend/.env.");
  const url = new URL(address);
  return new PrismaClient({
    adapter: new PrismaMariaDb({
      host: url.hostname,
      port: Number(url.port) || 3306,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.slice(1),
      connectionLimit: 5,
      // XAMPP's MySQL cuts long text and large numbers to fit without saying so. This makes it refuse them.
      sessionVariables: { sql_mode: "STRICT_ALL_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION" },
    }),
  });
}
