import type { Lists } from "../../../modules/transport/lists.ts";
import { today, tripRef } from "../../../modules/transport/ledger/ledger.ts";
import { letters, outgoing, readTemplate, reminders, type Letter, type SentMessage } from "../../../modules/transport/whatsapp/message.ts";
import { MAX_MESSAGE } from "../../../modules/whatsapp/status.ts";
import type { Prisma, PrismaClient } from "../../generated/client.ts";
import { find, hasErrors, Refused, type Call, type Routes } from "../http.ts";
import { note, reason } from "../logs.ts";
import { readActive } from "./contacts.ts";

const select = { id: true };
/** One with nobody to send it to is kept too, so the office can see it did not go. */
const row = (letter: Letter) => ({ ...letter, ...(letter.phone ? { status: "Waiting", problem: "" } : { status: "Failed", problem: "There is no phone number for this person." }) });

async function saveTemplate({ form, db, lists: { templates } }: Call, id?: number) {
  if (id) find(templates, id);
  const { template: data, errors } = readTemplate(form, templates.filter((one) => one.id !== id));
  if (hasErrors(errors)) return { errors };
  return id ? db.whatsappTemplate.update({ where: { id }, data, select }) : db.whatsappTemplate.create({ data, select });
}

/** Message templates, and the messages someone sends from a booking. */
export const messages: Routes = {
  "POST /templates": (call) => saveTemplate(call),
  "PUT /templates/:id": (call) => saveTemplate(call, call.ids[0]),
  "PUT /templates/active": async (call) => {
    await call.db.whatsappTemplate.updateMany(readActive(call));
    return { id: 0 };
  },
  "DELETE /templates/:id": async ({ ids: [id], db, lists: { templates } }) => {
    find(templates, id);
    return db.whatsappTemplate.delete({ where: { id }, select });
  },
  // `own` is "yes" when it was opened in the staff member's own WhatsApp, and only needs keeping
  "POST /trips/:id/messages": async ({ ids: [id], form, db, lists }) => {
    const letter = letters(find(lists.templates, Number(form.templateId)), find(lists.trips, id), lists).find(({ phone }) => phone === form.phone);
    if (!letter?.phone) throw new Refused(409, "This person's phone number has changed. Open the message again.");
    const text = (form.message ?? "").replace(/\r\n/g, "\n").trim();
    if (!text || text.length > MAX_MESSAGE) return { errors: { message: `Write a message of up to ${MAX_MESSAGE} letters.` } };
    await db.whatsappMessage.create({ data: { ...row({ ...letter, text }), ...(form.own === "yes" && { status: "Opened" }) } });
    return { id };
  },
  "POST /messages/:id/retry": async ({ ids: [id], db }) => {
    const { count } = await db.whatsappMessage.updateMany({ where: { id, status: "Failed", phone: { not: "" } }, data: { status: "Waiting", problem: "", at: new Date() } });
    if (!count) throw new Refused(409, "This message cannot be sent again.");
    return { id };
  },
};

/** Puts in line what a change should send. Runs inside the change, so both are saved or neither. */
export async function queue(db: Prisma.TransactionClient, before: Lists, after: Lists) {
  for (const { event, ...letter } of outgoing(before, after, today())) {
    // Undoing a step and doing it again gives the same words, which they already have. Two payments can truly be alike
    const again = event !== "received" && (await db.whatsappMessage.count({ where: { tripId: letter.tripId, phone: letter.phone, text: letter.text, status: { not: "Failed" } } }));
    if (!again) await db.whatsappMessage.create({ data: row(letter) });
  }
}

/** The newest messages, for the screen. */
export const readMessages = async (db: PrismaClient): Promise<SentMessage[]> =>
  (await db.whatsappMessage.findMany({ orderBy: { id: "desc" }, take: 500 })).map((one) => ({ ...one, at: one.at.toISOString(), status: one.status as SentMessage["status"] }));

type Deliver = (prisma: PrismaClient, phone: string, name: string, text: string) => Promise<void>;

/** Sends what is waiting, one at a time, and puts due reminders in line. */
export function createOutbox(prisma: PrismaClient, deliver: Deliver, readLists: (db: Prisma.TransactionClient) => Promise<Lists>) {
  let working = false;
  async function flush() {
    if (working) return;
    working = true;
    try {
      for (;;) {
        const next = await prisma.whatsappMessage.findFirst({ where: { status: "Waiting" }, orderBy: { id: "asc" } });
        if (!next) return;
        const { id, tripId, name, phone, text } = next;
        const mark = (from: string, status: string, problem = "") => prisma.whatsappMessage.updateMany({ where: { id, status: from }, data: { status, problem: problem.slice(0, 255), at: new Date() } });
        if (!(await mark("Waiting", "Sending")).count) continue; // taken by another copy of the program
        const entry = { area: "Transport", record: `${name}, ${tripRef(tripId)}`, details: [["Number", "", phone], ["Message", "", text]] as [string, string, string][] };
        try {
          await deliver(prisma, phone, name, text);
          await mark("Sending", "Sent");
          await note(prisma, { ...entry, kind: "whatsapp", title: "WhatsApp message sent" });
        } catch (error) {
          await mark("Sending", "Failed", reason(error));
          await note(prisma, { ...entry, kind: "error", title: "WhatsApp message not sent", details: [["Problem", "", reason(error)], ...entry.details] });
        }
      }
    } catch (error) {
      console.error("WhatsApp messages could not be sent:", error);
    } finally {
      working = false;
    }
  }

  /** Runs every few minutes. */
  async function tick() {
    try {
      // Left behind when the program stopped. It may have gone, so nobody gets it twice without someone looking
      await prisma.whatsappMessage.updateMany({ where: { status: "Sending", at: { lt: new Date(Date.now() - 15 * 60_000) } }, data: { status: "Failed", problem: "The portal stopped while sending this. Look at the chat before sending it again." } });
      if (await prisma.whatsappTemplate.count({ where: { active: true, event: "pending" } })) {
        const time = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
        for (const letter of reminders(await readLists(prisma), today(), time)) {
          const { templateId, tripId } = letter;
          if (!(await prisma.whatsappMessage.count({ where: { templateId, tripId } }))) await prisma.whatsappMessage.create({ data: row(letter) });
        }
      }
    } catch (error) {
      console.error("WhatsApp reminders could not be checked:", error);
    }
    await flush();
  }
  return { flush, tick };
}
