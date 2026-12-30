import type { Lists } from "../../../modules/transport/lists.ts";
import type { Trip } from "../../../modules/transport/ledger/ledger.ts";
import type { Prisma } from "../../generated/client.ts";
import { fromDate } from "../http.ts";
import { readTemplates } from "../whatsapp/outbox.ts";

/** ponytail: reads every record each time. Fine for some thousands of trips; load by date range when it gets slow. */
export async function readLists(db: Prisma.TransactionClient): Promise<Lists> {
  const orderBy = { id: "asc" } as const;
  const parties = await db.party.findMany({ orderBy });
  const transporters = await db.transporter.findMany({ orderBy, include: { vehicles: { orderBy, omit: { transporterId: true } } } });
  const trips = await db.trip.findMany({ orderBy, omit: { oldDriverId: true }, include: { loads: { orderBy: { place: "asc" }, omit: { tripId: true, place: true } } } });
  const payments = await db.payment.findMany({ orderBy });
  const expenses = await db.expense.findMany({ orderBy, omit: { createdAt: true } });
  const rates = await db.rate.findMany({ orderBy });
  const documents = await db.document.findMany({ orderBy });
  const templates = await readTemplates(db, "transport");
  const requests = await db.orderRequest.findMany({ orderBy });
  const offers = await db.lorryOffer.findMany({ orderBy });
  return {
    parties,
    transporters,
    rates,
    templates,
    requests: requests.map(({ at, tripId, ...one }) => ({ ...one, at: at.toISOString(), trip: tripId ?? 0 })),
    offers: offers.map((one) => ({ ...one, at: one.at.toISOString(), transporterId: one.transporterId ?? 0 })),
    trips: trips.map(({ dispute, ...trip }) => ({
      ...trip,
      date: fromDate(trip.date),
      started: fromDate(trip.started),
      delivered: fromDate(trip.delivered),
      transporterId: trip.transporterId ?? 0,
      status: trip.status as Trip["status"],
      ...(dispute && { dispute }),
    })),
    payments: payments.map(({ id, date, transporterId, tripId, amount, mode, reference, reversesId }) => ({
      id,
      date: fromDate(date),
      transporterId,
      trip: tripId ?? 0,
      amount,
      mode,
      reference,
      ...(reversesId && { reverses: reversesId }),
    })),
    expenses: expenses.map((expense) => ({ ...expense, date: fromDate(expense.date) })),
    documents: documents.map(({ id, tripId, type, number, date, file }) => ({ id, trip: tripId, type, number, date: fromDate(date), file })),
  };
}
