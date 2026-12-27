import type { PrismaClient } from "../generated/client.ts";
import { connect } from "./db.ts";

const held = globalThis as { joyGuruDatabase?: PrismaClient };
/** The one connection the whole program shares, or undefined when no database is set. */
export const database = () => (process.env.DATABASE_URL ? (held.joyGuruDatabase ??= connect()) : undefined);
