import type { Contact } from "../transport/contact.ts";
import type { Template } from "../whatsapp/template.ts";
import type { Bill } from "./bills/bill.ts";
import type { Payment } from "./payments/payment.ts";

export type Kind = "sale" | "purchase";
/** Someone cement is sold to or bought from. The two are kept apart, so a firm that does both has two records. */
export type TradeContact = Contact & {
  kind: "customer" | "supplier";
  /** One of CUSTOMER_TYPES. Empty for a supplier. */
  type: string;
  /** What was already pending when they were added: owed by a customer, or to a supplier. */
  opening: number;
};
/** Sold and bought by the bag. No stock is kept. `gst` is a percentage. */
export type Product = { id: number; name: string; hsn: string; gst: number; active: boolean };
/** Printed on every bill. Everything is empty until it is filled in. `terms` is formatted text, see cleanRich. `gstOn` allows GST on new bills, and `showGstin` prints our GSTIN on invoices without GST too. */
export type Business = { name: string; address: string; phone: string; gstin: string; bank: string; account: string; ifsc: string; upi: string; terms: string; gstOn: boolean; showGstin: boolean };

/** Everything the Trader screens work from, as the backend sends it. */
export type Lists = { contacts: TradeContact[]; products: Product[]; bills: Bill[]; payments: Payment[]; business: Business; templates: Template[] };
