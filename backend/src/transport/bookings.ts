import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ending, nextStep, readBooking, readDocument, readStep, stepBack, whyNotStart } from "../../../modules/transport/bookings/booking.ts";
import { text } from "../../../modules/transport/contact.ts";
import { today, tripMoney, tripRef, type Trip } from "../../../modules/transport/ledger/ledger.ts";
import { find, hasErrors, Refused, toDate, type Call, type Routes } from "../http.ts";
import type { Lists } from "../../../modules/transport/lists.ts";
import { letters, RULES } from "../../../modules/transport/whatsapp/message.ts";
import { addByHand, messageRoutes } from "../whatsapp/outbox.ts";
import { FILES } from "./files.ts";

const orNull = (day: string) => (day ? toDate(day) : null);
const progress = ({ status, started, delivered }: Pick<Trip, "status" | "started" | "delivered">) => ({ status, started: orNull(started), delivered: orNull(delivered) });

/** Checks and saves the order, its loads and its lorry. */
async function save({ form, db, lists: { parties, transporters, payments } }: Call, current?: Trip) {
  const { booking, errors } = readBooking(form, current && tripMoney(current, payments), transporters, today());
  booking.loads.forEach(({ partyId }, i) => {
    if (partyId && !parties.some(({ id }) => id === partyId)) errors[`partyId${ending(i)}`] ??= "This party was not found.";
  });
  if (hasErrors(errors)) return { errors };
  const { loads, ...rest } = booking;
  const data = { ...rest, date: toDate(rest.date), transporterId: rest.transporterId || null };
  const rows = { create: loads.map((load, i) => ({ ...load, place: i + 1 })) };
  if (!current) return db.trip.create({ data: { ...data, status: "Pending", loads: rows }, select: { id: true } });
  await db.load.deleteMany({ where: { tripId: current.id } });
  return db.trip.update({ where: { id: current.id }, data: { ...data, loads: rows }, select: { id: true } });
}

export const bookings: Routes = {
  ...messageRoutes<Lists>("transport", RULES),
  "POST /trips/:id/messages": ({ ids: [id], form, db, lists }) => addByHand(db, "transport", letters(find(lists.templates, Number(form.templateId)), find(lists.trips, id), lists).find(({ phone }) => phone === form.phone), form),
  // Made from a website request, it is marked on the request too
  "POST /trips": async (call) => {
    const request = call.form.requestId ? find(call.lists.requests, Number(call.form.requestId)) : undefined;
    if (request?.trip) throw new Refused(409, `This request already has a booking, ${tripRef(request.trip)}.`);
    const reply = await save(call);
    if (request && "id" in reply) await call.db.orderRequest.update({ where: { id: request.id }, data: { tripId: reply.id, closed: false } });
    return reply;
  },
  "PUT /trips/:id": async (call) => save(call, find(call.lists.trips, call.ids[0])),
  "DELETE /trips/:id": async ({ ids: [id], db, lists: { trips, payments, documents } }) => {
    find(trips, id);
    if (payments.some(({ trip }) => trip === id)) throw new Refused(409, `${tripRef(id)} has payments in the ledger, so it cannot be deleted.`);
    await db.trip.delete({ where: { id } });
    for (const one of documents) if (one.trip === id) await rm(resolve(FILES, String(one.id)), { force: true });
    return { id };
  },
  "POST /trips/:id/step": async ({ ids: [id], form, db, lists: { trips } }) => {
    const trip = find(trips, id);
    const step = nextStep(trip);
    if (!step) throw new Refused(409, `${tripRef(id)} is already delivered.`);
    const blocked = trip.status === "Pending" && whyNotStart(trip, trips);
    if (blocked) throw new Refused(409, blocked);
    const errors = readStep(form.date ?? "", trip, step, today());
    if (hasErrors(errors)) return { errors };
    return db.trip.update({ where: { id }, data: progress({ ...trip, status: step.status, [step.key]: form.date }), select: { id: true } });
  },
  "POST /trips/:id/undo": async ({ ids: [id], db, lists: { trips } }) => {
    const trip = find(trips, id);
    if (trip.status === "Pending") throw new Refused(409, `${tripRef(id)} has not started, so there is no step to undo.`);
    return db.trip.update({ where: { id }, data: progress(stepBack(trip)), select: { id: true } });
  },
  "PUT /trips/:id/dispute": async ({ ids: [id], form, db, lists: { trips } }) => {
    find(trips, id);
    const dispute = text(form, "reason");
    return dispute ? db.trip.update({ where: { id }, data: { dispute }, select: { id: true } }) : { errors: { reason: "Enter the reason." } };
  },
  "DELETE /trips/:id/dispute": async ({ ids: [id], db, lists: { trips } }) => {
    find(trips, id);
    return db.trip.update({ where: { id }, data: { dispute: null }, select: { id: true } });
  },

  // The file comes as base64 text in `data`, with its `fileName` and `fileType`
  "POST /trips/:id/documents": async ({ ids: [tripId], body, form, db, lists: { trips } }) => {
    find(trips, tripId);
    const bytes = Buffer.from(typeof body.data === "string" ? body.data : "", "base64");
    const file = bytes.length ? new File([bytes], form.fileName ?? "file", { type: form.fileType ?? "" }) : undefined;
    const { document, errors } = readDocument(form, file, today());
    if (hasErrors(errors)) return { errors };
    const { id } = await db.document.create({ data: { ...document, date: toDate(document.date), tripId, fileType: file?.type ?? "" } });
    if (file) {
      await mkdir(FILES, { recursive: true });
      await writeFile(resolve(FILES, String(id)), bytes);
    }
    return { id };
  },
  "DELETE /documents/:id": async ({ ids: [id], db, lists: { documents } }) => {
    find(documents, id);
    await db.document.delete({ where: { id } });
    await rm(resolve(FILES, String(id)), { force: true });
    return { id };
  },
};
