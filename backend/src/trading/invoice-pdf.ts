import PDFDocument from "pdfkit";
import { formatDate, rupees } from "../../../lib/format.ts";
import { formatPhone } from "../../../modules/transport/contact.ts";
import { today } from "../../../modules/transport/ledger/ledger.ts";
import { formatVehicle } from "../../../modules/transport/transporters/transporter.ts";
import { inWords, summaryOf, totals, two } from "../../../modules/trading/bills/bill.ts";
import type { Business, TradeContact } from "../../../modules/trading/lists.ts";
import { billMoney, billsPaidBy, receiptRef, type BillMoney } from "../../../modules/trading/payments/payment.ts";
import type { PrismaClient } from "../../generated/client.ts";
import type { Attachment } from "../whatsapp/whatsapp.ts";
import { readTrading } from "./lists.ts";

const NAVY = "#14284b";
const INK = "#1f2937";
const GREY = "#6b7280";
const LINE = "#d1d5db";
const LEFT = 40;
const WIDTH = 515;
const RIGHT = LEFT + WIDTH;
const BOTTOM = 800;

/** ponytail: the built-in PDF font has English letters only, and no rupee sign. Embed a font if names are ever in Bengali or Hindi. */
const plain = (words: string) => words.replaceAll("₹", "Rs ").replace(/[^\n\x20-\x7e\xa0-\xff–—‘’“”•…]/g, "?");

/** The lines of formatted text, with the numbers of a list written out. See cleanRich for the tags there can be. */
export function richLines(html: string) {
  const lines = [""];
  let count = -1; // below zero in a list with dots
  for (const [, tag, words] of html.matchAll(/<(\/?\w+)>|([^<]+)/g)) {
    if (words) lines[lines.length - 1] += words.replace(/\s+/g, " ").replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");
    else if (tag === "ol") count = 0;
    else if (tag === "ul") count = -1;
    else if (tag === "li") lines.push(count < 0 ? "• " : `${++count}. `);
    else if (/^(p|br|\/p|\/ol|\/ul)$/.test(tag) && !/^(\d+\. |• )?$/.test(lines.at(-1)!)) lines.push("");
  }
  return lines.map((line) => line.trim()).filter(Boolean);
}

/** One PDF of a customer's sales, each on its own page. */
async function invoicesPdf(title: string, bills: BillMoney[], contact: TradeContact, business: Business): Promise<Attachment> {
  const doc = new PDFDocument({ size: "A4", margins: { top: 40, left: LEFT, right: LEFT, bottom: 40 }, info: { Title: title } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => doc.on("data", (chunk: Buffer) => chunks.push(chunk)).on("end", () => resolve(Buffer.concat(chunks))).on("error", reject));
  bills.forEach((bill, i) => {
    if (i) doc.addPage();
    drawInvoice(doc, bill, contact, business);
  });
  doc.end();
  return { name: `${title.replace(/[^\w -]+/g, "-")}.pdf`, data: await done };
}

/** The same details as the invoice on the screen in modules/trading/bills/invoice.tsx. */
function drawInvoice(doc: PDFKit.PDFDocument, bill: BillMoney, contact: TradeContact, business: Business) {
  /** Writes a text in a column, and gives the height where it ends. */
  const put = (words: string, x: number, y: number, width: number, { size = 9.5, bold = false, color = INK, right = false } = {}) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size).fillColor(color).text(plain(words), x, y, { width, align: right ? "right" : "left" });
    return doc.y;
  };
  const rule = (y: number, color = LINE, thick = 0.7) => doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(thick).strokeColor(color).stroke();
  const room = (y: number, height: number) => (y + height <= BOTTOM ? y : (doc.addPage(), 40));

  const name = business.name || "Joy Guru Trader";
  const { lines, total } = totals(bill);
  const day = (date: string) => formatDate(date, { day: "2-digit", month: "short", year: "numeric" });

  let y = 40;
  if (bill.cancelled) y = put("CANCELLED", LEFT, y, WIDTH, { size: 14, bold: true, color: "#b91c1c" }) + 8;
  let left = put(name, LEFT, y, 290, { size: 17, bold: true, color: NAVY }) + 3;
  if (business.address) left = put(business.address, LEFT, left, 250);
  if (business.phone) left = put(`Phone ${formatPhone(business.phone)}`, LEFT, left, 250);
  if ((bill.gst || business.showGstin) && business.gstin) left = put(`GSTIN ${business.gstin}`, LEFT, left, 250, { bold: true });
  let side = put(bill.gst ? "Tax Invoice" : "Invoice", 345, y, 210, { size: 14, bold: true, right: true }) + 5;
  for (const [label, value] of [["Invoice number", bill.number], ["Date", day(bill.date)], ...(bill.due ? [["Pay by", day(bill.due)]] : []), ...(bill.vehicle ? [["Vehicle", formatVehicle(bill.vehicle)]] : [])]) {
    put(label, 345, side, 85, { color: GREY });
    side = put(value, 430, side, 125, { bold: true, right: true }) + 2;
  }
  y = Math.max(left, side) + 10;
  rule(y, NAVY, 1.5);

  y = put("Bill to", LEFT, y + 12, 300, { size: 8.5, color: GREY }) + 2;
  y = put(contact.name, LEFT, y, 320, { size: 11, bold: true }) + 1;
  const place = [contact.address, contact.city].filter(Boolean).join(", ");
  if (place) y = put(place, LEFT, y, 320);
  if (contact.phone) y = put(`Phone ${formatPhone(contact.phone)}`, LEFT, y, 320);
  if (bill.gst && contact.gstin) y = put(`GSTIN ${contact.gstin}`, LEFT, y, 320, { bold: true });

  type Column = [label: string, x: number, width: number, value: (i: number) => string];
  const columns: Column[] = [
    ["Product", LEFT, bill.gst ? 180 : 245, (i) => bill.items[i].name],
    ...(bill.gst ? [["HSN", 230, 60, (i) => bill.items[i].hsn] as Column] : []),
    ["Bags", 295, 50, (i) => String(bill.items[i].bags)],
    ["Rate", 350, 65, (i) => two.format(bill.items[i].rate)],
    ...(bill.gst ? [["GST", 420, 40, (i) => `${bill.items[i].gst}%`] as Column] : []),
    ["Amount", 465, 90, (i) => two.format(lines[i])],
  ];
  const number = (label: string) => label !== "Product" && label !== "HSN";
  y += 14;
  rule(y);
  for (const [label, x, width] of columns) put(label, x, y + 6, width, { size: 8.5, color: GREY, right: number(label) });
  y += 22;
  rule(y);
  bill.items.forEach((_, i) => {
    y = room(y, 40);
    const top = y + 6;
    y = Math.max(...columns.map(([label, x, width, value]) => put(value(i), x, top, width, { bold: label === "Product", right: number(label) }))) + 5;
    rule(y);
  });

  y = room(y + 14, 130);
  left = put("Amount in words", LEFT, y, 260, { size: 8.5, color: GREY }) + 2;
  left = put(`Rupees ${inWords(total)} Only`, LEFT, left, 260, { bold: true });
  if (bill.note) left = put(bill.note, LEFT, put("Note", LEFT, left + 10, 260, { size: 8.5, color: GREY }) + 2, 260);
  const amount = (label: string, value: string, size = 9.5, bold = false) => {
    put(label, 345, y, 110, { size, bold, color: bold ? INK : GREY });
    y = put(value, 430, y, 125, { size, bold, right: true }) + 4;
  };
  for (const [label, value] of summaryOf(bill)) amount(label, value);
  doc.moveTo(345, y).lineTo(RIGHT, y).lineWidth(0.7).strokeColor(LINE).stroke();
  y += 6;
  amount("Total", rupees(total), 12, true);
  if (!bill.cancelled) {
    amount("Paid", rupees(bill.paid));
    amount("Pending", rupees(bill.pending), 9.5, true);
  }
  y = Math.max(left, y) + 16;

  const terms = richLines(business.terms);
  if (terms.length) {
    y = room(y, 60);
    rule(y);
    y = put("Terms and conditions", LEFT, y + 10, WIDTH, { size: 8.5, bold: true }) + 3;
    for (const line of terms) y = put(line, LEFT, y, WIDTH, { size: 8 }) + 2;
  }
  const payTo = business.account || business.upi ? [business.bank, business.account && `Account ${business.account}`, business.account && business.ifsc && `IFSC ${business.ifsc}`, business.upi && `UPI ${business.upi}`].filter(Boolean) : [];
  y = room(y + 14, 75);
  if (payTo.length) put(payTo.join("\n"), LEFT, put("Pay to", LEFT, y, 280, { size: 8.5, color: GREY }) + 2, 280);
  put("Authorised signature", 335, put(`For ${name}`, 335, y + 40, 220, { right: true }) + 2, 220, { size: 8.5, color: GREY, right: true });
}

/** What goes with a message to a customer: the invoice of the sale, or the invoices a payment went towards. A message to anyone else, or about anything else, has none. */
export async function invoiceFor(db: PrismaClient, { billId, contactId, phone, about }: { billId?: number | null; contactId?: number | null; phone: string; about: string }) {
  const { bills, contacts, payments, business } = await readTrading(db);
  const contact = contacts.find(({ id, kind }) => id === contactId && kind === "customer");
  if (contact?.phone !== phone) return;
  // A message keeps the number of its payment, not the id
  const payment = billId ? undefined : payments.find((one) => one.contactId === contactId && receiptRef(one.id) === about);
  const chosen = payment ? billsPaidBy(payment, contact, bills, payments) : bills.filter((one) => one.id === billId && one.contactId === contactId);
  if (!chosen.length) return;
  const money = billMoney(bills, [contact], payments, today());
  const title = chosen.length === 1 ? `Invoice ${chosen[0].number}` : `Invoices ${about}`;
  return invoicesPdf(title, chosen.map(({ id }) => money.find((one) => one.id === id)!), contact, business);
}
