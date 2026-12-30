import type { Kind, Lists, TradeContact } from "../../../modules/trading/lists.ts";
import { NO_BUSINESS } from "../../../modules/trading/settings/business.ts";
import type { Prisma } from "../../generated/client.ts";
import { fromDate } from "../http.ts";
import { readTemplates } from "../whatsapp/outbox.ts";

/** ponytail: reads every record each time, as Transport does. Load by date range when it gets slow. */
export async function readTrading(db: Prisma.TransactionClient): Promise<Lists> {
  const orderBy = { id: "asc" } as const;
  const contacts = await db.tradeContact.findMany({ orderBy });
  const products = await db.tradeProduct.findMany({ orderBy });
  const bills = await db.tradeBill.findMany({ orderBy, omit: { series: true, serial: true, createdAt: true }, include: { items: { orderBy: { place: "asc" }, omit: { billId: true, place: true } } } });
  const payments = await db.tradePayment.findMany({ orderBy, omit: { createdAt: true } });
  const business = await db.tradeBusiness.findUnique({ where: { id: 1 }, omit: { id: true } });
  return {
    contacts: contacts.map((one) => ({ ...one, kind: one.kind as TradeContact["kind"] })),
    products,
    bills: bills.map((bill) => ({ ...bill, kind: bill.kind as Kind, date: fromDate(bill.date), due: fromDate(bill.due), items: bill.items.map(({ purchaseId, ...item }) => ({ ...item, rate: Number(item.rate), ...(purchaseId && { purchaseId }) })) })),
    payments: payments.map(({ reversesId, date, ...payment }) => ({ ...payment, date: fromDate(date), ...(reversesId && { reverses: reversesId }) })),
    business: business ?? NO_BUSINESS,
    templates: await readTemplates(db, "trading"),
  };
}
