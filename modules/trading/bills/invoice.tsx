import { formatDate, rupees } from "@/lib/format";
import { formatPhone } from "../../transport/contact";
import { formatVehicle } from "../../transport/transporters/transporter";
import type { Business, TradeContact } from "../lists";
import { billRef, inWords, totals, type Bill } from "./bill";

const two = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (date: string) => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? formatDate(date, { day: "2-digit", month: "short", year: "numeric" }) : "–");

/** The bill as it is printed. Also the preview beside the form, where much of it can still be empty. */
export function Invoice({ bill, contact, business, money }: { bill: Omit<Bill, "id"> & { id?: number }; contact?: TradeContact; business: Business; money?: { paid: number; pending: number } }) {
  const sale = bill.kind === "sale";
  const { lines, taxable, taxes, tax, roundOff, total } = totals(bill);
  const us = { name: business.name || "Joy Guru Trading", address: business.address, phone: business.phone, gstin: business.gstin };
  const them = contact && { name: contact.name, address: [contact.address, contact.city].filter(Boolean).join(", "), phone: contact.phone, gstin: contact.gstin };
  const [from, to] = sale ? [us, them] : [them, us];
  const number = sale ? bill.number || "Given when saved" : bill.number || "–";
  const facts = [
    [sale ? "Invoice number" : "Supplier's bill", number],
    ...(!sale && bill.id ? [["Our reference", billRef({ ...bill, id: bill.id })]] : []),
    ["Date", day(bill.date)],
    ...(bill.due ? [["Pay by", day(bill.due)]] : []),
    ...(bill.vehicle ? [["Vehicle", formatVehicle(bill.vehicle)]] : []),
  ];
  const summary: [string, string][] = [
    ...(bill.freight ? [["Freight and loading", two.format(bill.freight)] as [string, string]] : []),
    ...(bill.gst ? [["Taxable value", two.format(taxable)] as [string, string]] : []),
    ...taxes.flatMap(({ rate, tax }): [string, string][] => (bill.igst ? [[`IGST ${rate}%`, two.format(tax)]] : [[`CGST ${rate / 2}%`, two.format(tax / 2)], [`SGST ${rate / 2}%`, two.format(tax / 2)]])),
    ...(roundOff ? [["Round off", two.format(roundOff)] as [string, string]] : []),
  ];
  const cell = "px-2.5 py-2 first:pl-0 last:pr-0";

  return (
    <article className="relative bg-canvas text-cell text-ink-body">
      {bill.cancelled && <p className="mb-4 rounded-control bg-danger-soft px-4 py-2.5 text-center font-semibold text-danger">Cancelled</p>}
      <header className="flex flex-wrap justify-between gap-x-8 gap-y-4 border-b-2 border-navy pb-4">
        <div className="min-w-0">
          <p className="text-xl font-[650] tracking-tight text-navy">{from?.name ?? "Supplier"}</p>
          {from?.address && <p className="mt-1 max-w-80">{from.address}</p>}
          {from?.phone && <p>Phone {formatPhone(from.phone)}</p>}
          {bill.gst && from?.gstin && <p className="font-medium">GSTIN {from.gstin}</p>}
        </div>
        <div className="sm:text-right">
          <h2 className="text-section text-ink">{sale ? (bill.gst ? "Tax Invoice" : "Invoice") : "Purchase Bill"}</h2>
          <dl className="mt-1.5 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-left">
            {facts.map(([label, value]) => <div key={label} className="contents"><dt className="text-ink-meta">{label}</dt><dd className="font-medium text-ink sm:text-right">{value}</dd></div>)}
          </dl>
        </div>
      </header>

      <section className="py-4">
        <p className="text-helper text-ink-meta">Bill to</p>
        <p className="text-body font-semibold text-ink">{to?.name ?? "Customer"}</p>
        {to?.address && <p className="max-w-96">{to.address}</p>}
        {to?.phone && <p>Phone {formatPhone(to.phone)}</p>}
        {bill.gst && to?.gstin && <p className="font-medium">GSTIN {to.gstin}</p>}
      </section>

      <div className="overflow-x-auto">
        <table className="w-full text-left tabular-nums">
          <thead className="border-y border-line text-helper text-ink-meta">
            <tr>
              <th scope="col" className={cell}>Product</th>
              {bill.gst && <th scope="col" className={cell}>HSN</th>}
              <th scope="col" className={`${cell} text-right`}>Bags</th>
              <th scope="col" className={`${cell} text-right`}>Rate</th>
              {bill.gst && <th scope="col" className={`${cell} text-right`}>GST</th>}
              <th scope="col" className={`${cell} text-right`}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {bill.items.map((item, i) => (
              <tr key={i} className="border-b border-line">
                <th scope="row" className={`${cell} font-medium text-ink`}>{item.name}</th>
                {bill.gst && <td className={cell}>{item.hsn}</td>}
                <td className={`${cell} text-right`}>{item.bags}</td>
                <td className={`${cell} text-right`}>{two.format(item.rate)}</td>
                {bill.gst && <td className={`${cell} text-right`}>{item.gst}%</td>}
                <td className={`${cell} text-right`}>{two.format(lines[i])}</td>
              </tr>
            ))}
            {!bill.items.length && <tr><td colSpan={6} className="py-6 text-center text-ink-meta">No products yet</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-x-10 gap-y-4 break-inside-avoid">
        <div className="max-w-80 min-w-48 flex-1">
          <p className="text-helper text-ink-meta">Amount in words</p>
          <p className="font-medium text-ink">Rupees {inWords(total)} Only</p>
          {bill.note && <p className="mt-3"><span className="block text-helper text-ink-meta">Note</span>{bill.note}</p>}
        </div>
        <dl className="w-full space-y-1.5 tabular-nums sm:w-68">
          {summary.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-ink-meta">{label}</dt><dd>{value}</dd></div>)}
          <div className="flex justify-between gap-4 border-t border-line pt-2 text-section text-ink"><dt>Total</dt><dd>{rupees(total)}</dd></div>
          {money && !bill.cancelled && (
            <>
              <div className="flex justify-between gap-4"><dt className="text-ink-meta">Paid</dt><dd>{rupees(money.paid)}</dd></div>
              <div className="flex justify-between gap-4 font-semibold text-ink"><dt>Pending</dt><dd>{rupees(money.pending)}</dd></div>
            </>
          )}
        </dl>
      </div>

      {sale && (
        <footer className="mt-6 flex flex-wrap items-end justify-between gap-6 border-t border-line pt-4 break-inside-avoid">
          <div className="max-w-96 space-y-3">
            {(business.account || business.upi) && (
              <div>
                <p className="text-helper text-ink-meta">Pay to</p>
                {business.bank && <p>{business.bank}</p>}
                {business.account && <p>Account {business.account}</p>}
                {business.account && business.ifsc && <p>IFSC {business.ifsc}</p>}
                {business.upi && <p>UPI {business.upi}</p>}
              </div>
            )}
            {business.terms && <div><p className="text-helper text-ink-meta">Terms</p><p>{business.terms}</p></div>}
          </div>
          <p className="ml-auto pt-12 text-right">For {us.name}<span className="block text-helper text-ink-meta">Authorised signature</span></p>
        </footer>
      )}
      {tax > 0 && !sale && <p className="mt-4 text-helper text-ink-meta">GST on this purchase: ₹{two.format(tax)}</p>}
    </article>
  );
}
