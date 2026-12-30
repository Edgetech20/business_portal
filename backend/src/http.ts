import type { Detail } from "../../modules/logs/log.ts";
import type { Lists } from "../../modules/transport/lists.ts";
import type { Prisma } from "../generated/client.ts";

/** Stops a request with a message for the person using the screen. */
export class Refused extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** `Records` is what is loaded before the change, to check it against. */
export type Call<Records = Lists> = {
  /** Numbers in the address, in order. */
  ids: number[];
  body: Record<string, unknown>;
  /** The text values in the body, as typed in a form. */
  form: Record<string, string>;
  /** Everything a call writes is saved together, or not at all. */
  db: Prisma.TransactionClient;
  lists: Records;
  /** The login this call came from. */
  session: string;
};
/** The record saved, or a message for each field that needs fixing. */
export type Reply = { id: number; /** For the system log, when the records do not show what was done. */ log?: { record: string; details: Detail[] } } | { errors: Record<string, string> };
/** Method and address, where :id stands for a number. */
export type Routes<Records = Lists> = Record<string, (call: Call<Records>) => Promise<Reply>>;

export const hasErrors = (errors: Record<string, string>) => Object.keys(errors).length > 0;

/** The row with this id, or a 404. */
export function find<Row extends { id: number }>(rows: Row[], id: number) {
  const row = rows.find((one) => one.id === id);
  if (!row) throw new Refused(404, "This record was not found. It may have been deleted.");
  return row;
}

export function toDate(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || fromDate(date) !== day) throw new Refused(400, "That date does not exist.");
  return date;
}
export const fromDate = (date: Date | null) => date?.toISOString().slice(0, 10) ?? "";
