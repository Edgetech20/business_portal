import { text } from "../../../modules/transport/contact.ts";
import { offerRef, requestRef } from "../../../modules/transport/requests/request.ts";
import { readLoad, readOffer } from "../../../modules/website/enquiry.ts";
import type { PrismaClient } from "../../generated/client.ts";
import { find, hasErrors, Refused, type Reply, type Routes } from "../http.ts";
import { note, type Entry } from "../logs.ts";
import { readSite } from "../website/website.ts";

const DAY = 864e5;
/** Anyone can send these, so one phone number, and everyone together, can only send so many of each. */
const PER_PHONE = 5;
const PER_DAY = 200;

async function limit(count: (where: { at: { gte: Date }; phone?: string }) => Promise<number>, phone: string) {
  const at = { gte: new Date(Date.now() - DAY) };
  if ((await count({ at, phone })) >= PER_PHONE || (await count({ at })) >= PER_DAY) throw new Refused(429, "We cannot take more requests here today. Please call us.");
}

/** What the website sends. Nobody is logged in here. */
export const FROM_WEBSITE: Record<string, (prisma: PrismaClient, form: Record<string, string>, request: Entry["request"]) => Promise<Reply>> = {
  "/load": async (prisma, form, request) => {
    const { load, errors } = readLoad(form, (await readSite(prisma)).texts);
    if (hasErrors(errors)) return { errors };
    await limit((where) => prisma.orderRequest.count({ where }), load.phone);
    const { id } = await prisma.orderRequest.create({ data: load, select: { id: true } });
    await note(prisma, { kind: "change", area: "Transport", title: "Order request from the website", record: `${requestRef(id)}, ${load.name}`, request });
    return { id };
  },
  "/lorry": async (prisma, form, request) => {
    const { offer, errors } = readOffer(form);
    if (hasErrors(errors)) return { errors };
    await limit((where) => prisma.lorryOffer.count({ where }), offer.phone);
    const { id } = await prisma.lorryOffer.create({ data: offer, select: { id: true } });
    await note(prisma, { kind: "change", area: "Transport", title: "Lorry offer from the website", record: `${offerRef(id)}, ${offer.name}`, request });
    return { id };
  },
};

const select = { id: true };
export const requests: Routes = {
  "PUT /requests/:id/closed": async ({ ids: [id], form, db, lists }) => {
    if (find(lists.requests, id).trip) throw new Refused(409, "This request already has a booking.");
    return db.orderRequest.update({ where: { id }, data: { closed: text(form, "closed") === "yes" }, select });
  },
  "DELETE /requests/:id": async ({ ids: [id], db, lists }) => {
    find(lists.requests, id);
    return db.orderRequest.delete({ where: { id }, select });
  },
  "PUT /offers/:id/closed": async ({ ids: [id], form, db, lists }) => {
    if (find(lists.offers, id).transporterId) throw new Refused(409, "This owner is already a transporter.");
    return db.lorryOffer.update({ where: { id }, data: { closed: text(form, "closed") === "yes" }, select });
  },
  "DELETE /offers/:id": async ({ ids: [id], db, lists }) => {
    find(lists.offers, id);
    return db.lorryOffer.delete({ where: { id }, select });
  },
};
