import type { TripDocument } from "./bookings/booking.ts";
import type { Rate } from "./brokerage/rates.ts";
import type { Party } from "./contact.ts";
import type { Expense } from "./expenses/expense.ts";
import type { Payment, Trip } from "./ledger/ledger.ts";
import type { LorryOffer, OrderRequest } from "./requests/request.ts";
import type { Template } from "../whatsapp/template.ts";
import type { Transporter } from "./transporters/transporter.ts";

/** Everything the Transport screens work from, as the backend sends it. */
export type Lists = { parties: Party[]; transporters: Transporter[]; trips: Trip[]; payments: Payment[]; expenses: Expense[]; rates: Rate[]; documents: TripDocument[]; templates: Template[]; requests: OrderRequest[]; offers: LorryOffer[] };
