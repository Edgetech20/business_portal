import { SAMPLE_EXPENSES, SAMPLE_PARTIES, SAMPLE_PAYMENTS, SAMPLE_RATES, SAMPLE_TRIPS } from "../../modules/transport/sample.ts";
import { SAMPLE_TRANSPORTERS } from "../../modules/transport/transporters/sample.ts";
import type { PrismaClient } from "../generated/client.ts";
import { toDate } from "./http.ts";

/** Fills an empty database with the sample records. Does nothing when there is anything in it. */
export async function seed(prisma: PrismaClient) {
  if ((await prisma.party.count()) + (await prisma.transporter.count()) + (await prisma.trip.count()) + (await prisma.rate.count()) + (await prisma.expense.count())) return false;
  await prisma.$transaction(async (db) => {
    await db.party.createMany({ data: SAMPLE_PARTIES });
    for (const { vehicles, ...transporter } of SAMPLE_TRANSPORTERS) {
      await db.transporter.create({ data: { ...transporter, vehicles: { create: vehicles.map(({ id: _, ...vehicle }) => vehicle) } } });
    }
    for (const { loads, date, started, delivered, transporterId, ...trip } of SAMPLE_TRIPS)
      await db.trip.create({
        data: {
          ...trip,
          date: toDate(date),
          started: started ? toDate(started) : null,
          delivered: delivered ? toDate(delivered) : null,
          transporterId: transporterId || null,
          loads: { create: loads.map((load, i) => ({ ...load, place: i + 1 })) },
        },
      });
    await db.payment.createMany({ data: SAMPLE_PAYMENTS.map(({ trip, date, reverses: _, ...payment }) => ({ ...payment, date: toDate(date), tripId: trip })) });
    await db.rate.createMany({ data: SAMPLE_RATES });
    await db.expense.createMany({ data: SAMPLE_EXPENSES.map((expense) => ({ ...expense, date: toDate(expense.date) })) });
  }, { timeout: 30000 });
  return true;
}

if (import.meta.main) {
  const { connect } = await import("./db.ts");
  const prisma = connect();
  console.log((await seed(prisma)) ? "Sample records added." : "The database already has records, so nothing was added.");
  await prisma.$disconnect();
}
