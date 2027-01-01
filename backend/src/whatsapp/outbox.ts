import { today } from "../../../modules/transport/ledger/ledger.ts";
import { MAX_MESSAGE } from "../../../modules/whatsapp/status.ts";
import { readTemplate, REMINDER, type Letter, type Outgoing, type Rules, type SentMessage, type Template } from "../../../modules/whatsapp/template.ts";
import type { Prisma, PrismaClient } from "../../generated/client.ts";
import { find, hasErrors, Refused, type Call as AnyCall, type Reply, type Routes } from "../http.ts";
import { note, reason } from "../logs.ts";
import type { Attachment } from "./whatsapp.ts";
import type { Office } from "./whatsapp-login.ts";

type Db = Prisma.TransactionClient;
type WithTemplates = { templates: Template[] };
const select = { id: true };
/** One with nobody to send it to is kept too, so the office can see it did not go. */
const row = (business: Office, letter: Letter) => ({ ...letter, business, ...(letter.phone ? { status: "Waiting", problem: "" } : { status: "Failed", problem: "There is no phone number for this person." }) });
/** The records a message is about. */
const about = ({ tripId = null, contactId = null, billId = null }: Letter) => ({ tripId, contactId, billId });

export const readTemplates = (db: Db, business: Office): Promise<Template[]> => db.whatsappTemplate.findMany({ where: { business }, orderBy: { id: "asc" }, omit: { business: true } });

/** Changing one business's templates, and sending a message again. */
export function messageRoutes<Lists extends WithTemplates>(business: Office, rules: Rules): Routes<Lists> {
  type Call = AnyCall<Lists>;
  async function save({ form, db, lists: { templates } }: Call, id?: number): Promise<Reply> {
    if (id) find(templates, id);
    const { template, errors } = readTemplate(form, templates.filter((one) => one.id !== id), rules);
    if (hasErrors(errors)) return { errors };
    const data = { ...template, business };
    return id ? db.whatsappTemplate.update({ where: { id }, data, select }) : db.whatsappTemplate.create({ data, select });
  }
  return {
    "POST /templates": (call) => save(call),
    "PUT /templates/:id": (call) => save(call, call.ids[0]),
    "PUT /templates/active": async ({ db, body: { ids, active } }) => {
      if (!Array.isArray(ids) || !ids.every(Number.isInteger) || typeof active !== "boolean") throw new Refused(400, "Choose the records to change.");
      await db.whatsappTemplate.updateMany({ where: { business, id: { in: ids as number[] } }, data: { active } });
      return { id: 0 };
    },
    "DELETE /templates/:id": async ({ ids: [id], db, lists: { templates } }) => {
      find(templates, id);
      return db.whatsappTemplate.delete({ where: { id }, select });
    },
    "POST /messages/:id/retry": async ({ ids: [id], db }) => {
      const { count } = await db.whatsappMessage.updateMany({ where: { id, business, status: "Failed", phone: { not: "" } }, data: { status: "Waiting", problem: "", at: new Date() } });
      if (!count) throw new Refused(409, "This message cannot be sent again.");
      return { id };
    },
  };
}

/** Puts in line a message someone wrote. `own` is "yes" when it was opened in their own WhatsApp, and only needs keeping. */
export async function addByHand(db: Db, business: Office, letter: Letter | undefined, form: Record<string, string>): Promise<Reply> {
  if (!letter?.phone) throw new Refused(409, "This person's phone number has changed. Open the message again.");
  const text = (form.message ?? "").replace(/\r\n/g, "\n").trim();
  if (!text || text.length > MAX_MESSAGE) return { errors: { message: `Write a message of up to ${MAX_MESSAGE} letters.` } };
  const own = form.own === "yes";
  const { id } = await db.whatsappMessage.create({ data: { ...row(business, { ...letter, text }), ...(own && { status: "Opened" }) } });
  return { id, log: { record: `${letter.name}, ${letter.about}`, details: [["Number", "", letter.phone], ["Message", "", text], ["Sent from", "", own ? "Own WhatsApp" : "Office number"]] } };
}

type Options<Lists> = {
  business: Office;
  /** The business's name in the system log. */
  area: string;
  deliver: (prisma: PrismaClient, phone: string, name: string, text: string, file?: Attachment) => Promise<void>;
  /** What goes with a message, made when it is sent so it is up to date. */
  attach?: (prisma: PrismaClient, message: Pick<Letter, "contactId" | "billId" | "phone" | "about">) => Promise<Attachment | undefined>;
  readLists: (db: Db) => Promise<Lists>;
  outgoing: (before: Lists, after: Lists, now: string) => Outgoing[];
  reminders: (lists: Lists, now: string, time: string) => Letter[];
};

/** One business's messages: puts them in line, and sends what is waiting one at a time. */
export function createOutbox<Lists extends WithTemplates>(prisma: PrismaClient, { business, area, deliver, attach, readLists, outgoing, reminders }: Options<Lists>) {
  let working = false;
  async function flush() {
    if (working) return;
    working = true;
    try {
      for (;;) {
        const next = await prisma.whatsappMessage.findFirst({ where: { business, status: "Waiting" }, orderBy: { id: "asc" } });
        if (!next) return;
        const { id, name, phone, text } = next;
        const mark = (from: string, status: string, problem = "") => prisma.whatsappMessage.updateMany({ where: { id, status: from }, data: { status, problem: problem.slice(0, 255), at: new Date() } });
        if (!(await mark("Waiting", "Sending")).count) continue; // taken by another copy of the program
        const entry = { area, record: `${name}, ${next.about}`, details: [["Number", "", phone], ["Message", "", text]] as [string, string, string][] };
        try {
          const file = await attach?.(prisma, next);
          await deliver(prisma, phone, name, text, file);
          await mark("Sending", "Sent");
          await note(prisma, { ...entry, kind: "whatsapp", title: "WhatsApp message sent", details: [...entry.details, ...(file ? [["Attached", "", file.name] as [string, string, string]] : [])] });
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
      await prisma.whatsappMessage.updateMany({ where: { business, status: "Sending", at: { lt: new Date(Date.now() - 15 * 60_000) } }, data: { status: "Failed", problem: "The portal stopped while sending this. Look at the chat before sending it again." } });
      if (await prisma.whatsappTemplate.count({ where: { business, active: true, event: REMINDER } })) {
        const time = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
        for (const letter of reminders(await readLists(prisma), today(), time))
          if (!(await prisma.whatsappMessage.count({ where: { business, templateId: letter.templateId, ...about(letter) } }))) await prisma.whatsappMessage.create({ data: row(business, letter) });
      }
    } catch (error) {
      console.error("WhatsApp reminders could not be checked:", error);
    }
    await flush();
  }

  /** Puts in line what a change should send. Runs inside the change, so both are saved or neither. */
  async function queue(db: Db, before: Lists, after: Lists) {
    for (const { again, ...letter } of outgoing(before, after, today())) {
      const had = !again && (await db.whatsappMessage.count({ where: { business, ...about(letter), phone: letter.phone, text: letter.text, status: { not: "Failed" } } }));
      if (!had) await db.whatsappMessage.create({ data: row(business, letter) });
    }
  }

  /** The newest messages, for the screen. */
  const read = async (): Promise<SentMessage[]> =>
    (await prisma.whatsappMessage.findMany({ where: { business }, orderBy: { id: "desc" }, take: 500, omit: { business: true } })).map((one) => ({ ...one, at: one.at.toISOString(), status: one.status as SentMessage["status"] }));

  return { flush, tick, queue, read };
}
