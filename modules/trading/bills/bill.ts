import { ending } from "../../transport/bookings/booking.ts";
import { code, text, type Errors } from "../../transport/contact.ts";
import type { Kind, Lists } from "../lists.ts";
import { readRupees, readTradeContact } from "../contacts/contact.ts";
import { lotsOf, soldFrom } from "./lots.ts";

/** A product as it was when billed, so a later change to the product leaves old bills alone. */
export type Item = { productId: number; name: string; hsn: string; gst: number; bags: number; /** Rupees for a bag before GST, up to two decimals. */ rate: number; /** On a sale, the purchase the bags came from. Left out when it was not chosen. */ purchaseId?: number };
export type Bill = {
  id: number;
  kind: Kind;
  contactId: number;
  date: string;
  /** When payment is expected. Empty when no date was agreed. */
  due: string;
  gst: boolean;
  /** GST between two states: one IGST instead of CGST and SGST. */
  igst: boolean;
  /** Ours on a sale. The supplier's own on a purchase, which may be empty. */
  number: string;
  vehicle: string;
  /** Freight and loading charged on the bill, before GST. Whole rupees. */
  freight: number;
  note: string;
  /** Kept with its number, but out of every balance. A bill can also be deleted, which leaves nothing. */
  cancelled: boolean;
  items: Item[];
};

export const MAX_ITEMS = 10;
export const billRef = ({ kind, id, number }: Pick<Bill, "kind" | "id" | "number">) => (kind === "sale" ? number : `PB-${id}`);

/** Shared by a purchase and every sale made from it, as in CY-12. A sale from several purchases is in each of their cycles, and one with no purchase chosen is in none. */
export const cycleOf = ({ kind, id, items }: Pick<Bill, "kind" | "id" | "items">) => [...new Set(kind === "purchase" ? [id] : items.flatMap(({ purchaseId }) => purchaseId ?? []))].map((one) => `CY-${one}`).join(", ");

/** Why a bill cannot be cancelled or deleted, or nothing if it can. */
export function whyKeepBill(bill: Bill, bills: Bill[]) {
  const sales = bill.kind === "purchase" ? [...new Set(soldFrom(bill.id, bills).map(({ sale }) => billRef(sale)))] : [];
  return sales.length ? `Bags from ${billRef(bill)} are sold in ${sales.slice(0, 3).join(", ")}${sales.length > 3 ? ` and ${sales.length - 3} more` : ""}. Change, cancel or delete those sales first.` : "";
}

/** "26-27" for a date in the year that starts in April 2026. */
export function yearOf(date: string) {
  const [year, month] = date.split("-").map(Number);
  const start = month < 4 ? year - 1 : year;
  return `${String(start).slice(2)}-${String(start + 1).slice(2)}`;
}
/** GST bills and the others are numbered apart, from 1 each financial year. */
export const seriesOf = (gst: boolean, date: string) => `${gst ? "GST" : "INV"}/${yearOf(date)}`;
export const numberOf = (series: string, serial: number) => `${series}/${String(serial).padStart(3, "0")}`;

/** All amounts on a bill. Worked out in paise, given in rupees, with the total rounded to a whole rupee. */
export function totals({ items, freight, gst, igst }: Pick<Bill, "items" | "freight" | "gst" | "igst">) {
  const lines = items.map(({ bags, rate }) => Math.round(bags * Math.round(rate * 100)));
  const goods = lines.reduce((sum, line) => sum + line, 0);
  const groups = new Map<number, number>();
  items.forEach((item, i) => groups.set(item.gst, (groups.get(item.gst) ?? 0) + lines[i]));
  // Freight on the bill is taxed with the goods, at the highest rate among them
  const top = Math.max(0, ...groups.keys());
  if (freight) groups.set(top, (groups.get(top) ?? 0) + freight * 100);
  const taxes = gst
    ? [...groups].filter(([rate]) => rate).map(([rate, taxable]) => {
        const half = Math.round((taxable * rate) / 200);
        return { rate, taxable: taxable / 100, tax: (igst ? Math.round((taxable * rate) / 100) : half * 2) / 100 };
      })
    : [];
  const taxable = goods + freight * 100;
  const tax = Math.round(taxes.reduce((sum, one) => sum + one.tax * 100, 0));
  const total = Math.round((taxable + tax) / 100);
  return { lines: lines.map((line) => line / 100), taxable: taxable / 100, taxes, tax: tax / 100, roundOff: Math.round(total * 100 - taxable - tax) / 100, total };
}
export const two = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** The lines between the products and the total: freight, tax and rounding. */
export function summaryOf(bill: Pick<Bill, "items" | "freight" | "gst" | "igst">) {
  const { taxable, taxes, roundOff } = totals(bill);
  const summary: [string, string][] = [
    ...(bill.freight ? [["Freight and loading", two.format(bill.freight)] as [string, string]] : []),
    ...(bill.gst ? [["Taxable value", two.format(taxable)] as [string, string]] : []),
    ...taxes.flatMap(({ rate, tax }): [string, string][] => (bill.igst ? [[`IGST ${rate}%`, two.format(tax)]] : [[`CGST ${rate / 2}%`, two.format(tax / 2)], [`SGST ${rate / 2}%`, two.format(tax / 2)]])),
    ...(roundOff ? [["Round off", two.format(roundOff)] as [string, string]] : []),
  ];
  return summary;
}
export const totalOf = (bill: Bill) => totals(bill).total;
export const bagsOf = ({ items }: Pick<Bill, "items">) => items.reduce((sum, { bags }) => sum + bags, 0);
/** Cement comes in 50 kg bags, so 20 bags are a tonne. */
export const metricTons = (bags: number) => bags / 20;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** `current` is the bill being edited. A sale with a name and no contactId is to someone new: `customer` is to be saved first, and the bill given their id. */
export function readBill(form: Record<string, string>, kind: Kind, { contacts, products, bills, business }: Lists, now: string, current?: Bill) {
  const errors: Errors = {};
  const who = kind === "sale" ? "customer" : "supplier";
  const fresh = kind === "sale" && !form.contactId && form.name?.trim() ? readTradeContact({ ...form, kind: "customer" }, contacts) : undefined;
  const contact = fresh ? { ...fresh.contact, id: 0 } : contacts.find(({ id, kind: side }) => id === Number(form.contactId) && side === who);
  Object.assign(errors, fresh?.errors);
  if (!contact) errors.contactId = `Choose the ${who}.`;

  const bill = {
    kind,
    contactId: contact?.id ?? 0,
    date: form.date ?? "",
    due: form.due ?? "",
    gst: form.gst === "yes",
    igst: false,
    number: kind === "purchase" ? text(form, "number").toUpperCase() : (current?.number ?? ""),
    vehicle: code(form, "vehicle"),
    freight: readRupees(form.freight),
    note: text(form, "note"),
    items: [] as Item[],
  };
  if (!DATE.test(bill.date)) errors.date = "Enter the date.";
  else if (bill.date > now) errors.date = "The date cannot be in the future.";
  if (bill.due && !DATE.test(bill.due)) errors.due = "Enter the date.";
  else if (bill.due && bill.due < bill.date) errors.due = "This is before the bill date.";
  if (!Number.isInteger(bill.freight) || bill.freight < 0 || bill.freight > 1e7) errors.freight = "Enter a whole amount in rupees.";
  if (bill.vehicle && !/^[A-Z0-9]{4,16}$/.test(bill.vehicle)) errors.vehicle = "Enter a valid vehicle number.";

  // A bill that already has GST keeps it
  if (bill.gst && !business.gstOn && !current?.gst) errors.gst = "GST is turned off in Settings.";
  else if (kind === "sale" && bill.gst && !business.gstin) errors.gst = "Add your GSTIN in Settings before making a GST bill.";
  if (kind === "purchase" && bill.gst && contact && !contact.gstin) errors.gst = `Add the GSTIN of ${contact.name} first.`;
  // The first two digits of a GSTIN are the state. A customer without one is taken to be in ours
  bill.igst = bill.gst && Boolean(business.gstin && contact?.gstin) && business.gstin.slice(0, 2) !== contact!.gstin.slice(0, 2);
  // A sale keeps its number, so it has to stay in the same series
  if (kind === "sale" && current && !errors.date) {
    if (current.gst !== bill.gst) errors.gst = "This cannot change after the bill is numbered. Cancel it and make a new one.";
    if (yearOf(current.date) !== yearOf(bill.date)) errors.date = "This has to stay in the same financial year.";
  }
  if (kind === "purchase" && bill.number && contact) {
    const twin = bills.find((one) => one.kind === kind && !one.cancelled && one.id !== current?.id && one.contactId === contact.id && one.number === bill.number && yearOf(one.date) === yearOf(bill.date));
    if (twin) errors.number = `Already entered as ${billRef(twin)}.`;
  }

  for (let i = 0; i < MAX_ITEMS; i++) {
    const end = ending(i);
    if (i && form[`productId${end}`] === undefined) break;
    const product = products.find(({ id }) => id === Number(form[`productId${end}`]));
    const bags = readRupees(form[`bags${end}`]);
    const price = (form[`rate${end}`] ?? "").replace(/[,\s]/g, "");
    if (!product) errors[`productId${end}`] = "Choose the product.";
    if (!Number.isInteger(bags) || bags < 1 || bags > 100000) errors[`bags${end}`] = "Enter the bags.";
    if (!/^\d{1,5}(\.\d{1,2})?$/.test(price) || !Number(price)) errors[`rate${end}`] = "Enter the rate.";
    if (!product) continue;
    // The name and tax stay as they were on this bill, even if the product has changed since
    const before = current?.items.find(({ productId }) => productId === product.id);
    const { name, hsn, gst } = before ?? product;
    const item: Item = { productId: product.id, name, hsn, gst, bags, rate: Number(price) };
    const purchaseId = kind === "sale" ? Number(form[`purchaseId${end}`]) : 0;
    if (purchaseId) {
      const purchase = bills.find((one) => one.id === purchaseId && one.kind === "purchase" && !one.cancelled);
      // What this bill had taken before is free again, and lines above this one have taken theirs
      const lot = purchase && lotsOf(purchase, bills.filter(({ id }) => id !== current?.id)).find(({ productId }) => productId === product.id);
      const left = lot ? lot.left - bill.items.reduce((sum, one) => sum + (one.purchaseId === purchaseId && one.productId === product.id ? one.bags : 0), 0) : 0;
      if (!lot) errors[`purchaseId${end}`] = "This product was not on that purchase.";
      else if (purchase.date > bill.date) errors[`purchaseId${end}`] = "This was bought after the date of the sale.";
      else if (bags > left) errors[`bags${end}`] ??= `Only ${left} bags are left from ${billRef(purchase)}.`;
      item.purchaseId = purchaseId;
    }
    bill.items.push(item);
  }

  // Bags already sold from a purchase have to stay on it
  const sold = kind === "purchase" && current ? soldFrom(current.id, bills) : [];
  if (sold.some(({ sale }) => sale.date < bill.date)) errors.date ??= "Some of this was sold before this date.";
  for (const productId of new Set(sold.map(({ item }) => item.productId))) {
    const taken = sold.reduce((sum, { item }) => sum + (item.productId === productId ? item.bags : 0), 0);
    const kept = bill.items.reduce((sum, item) => sum + (item.productId === productId ? item.bags : 0), 0);
    const at = bill.items.findIndex((item) => item.productId === productId);
    if (kept < taken) errors[at < 0 ? "productId" : `bags${ending(at)}`] ??= `${taken} bags of ${sold.find(({ item }) => item.productId === productId)!.item.name} from this purchase are already sold.`;
  }
  return { bill, errors, customer: fresh?.contact };
}

const ONES = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(" ");
const TENS = "Zero Ten Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(" ");
/** A whole number in Indian words: 125000 is "One Lakh Twenty Five Thousand". */
export function inWords(amount: number): string {
  if (amount < 20) return ONES[amount];
  for (const [size, name] of [[1e7, "Crore"], [1e5, "Lakh"], [1000, "Thousand"], [100, "Hundred"]] as const) {
    if (amount >= size) return [inWords(Math.floor(amount / size)), name, amount % size ? inWords(amount % size) : ""].filter(Boolean).join(" ");
  }
  return [TENS[Math.floor(amount / 10)], amount % 10 ? ONES[amount % 10] : ""].filter(Boolean).join(" ");
}
