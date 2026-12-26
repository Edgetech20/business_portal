"use client";

import Link from "next/link";
import { FigureBanner, type Figure } from "@/components/brand/figure-banner";
import { Panel } from "@/components/ui/panel";
import { formatDate, rupees } from "@/lib/format";
import { SplitPanel } from "../../transport/dashboard/split-panel";
import { TrendPlot } from "../../transport/dashboard/trend-plot";
import { today } from "../../transport/ledger/ledger";
import { billRef, totals } from "../bills/bill";
import { BillBadge } from "../bills/bills";
import { CUSTOMER_TYPES } from "../contacts/contact";
import { billMoney, settle } from "../payments/payment";
import { lastMonths } from "../reports/report";
import { useTrading } from "../store";

const monthName = (month: string, options: Intl.DateTimeFormatOptions) => formatDate(`${month}-01`, options);

export function Overview({ startsNight }: { startsNight: boolean }) {
  const lists = useTrading();
  const { contacts, bills, payments } = lists;
  const months = lastMonths(lists, today());
  const [before, now] = months.slice(-2);
  const figure = (key: Exclude<keyof typeof now, "month">, label: string, rise?: Figure["rise"]): Figure => ({ label, rise, format: rupees, now: now[key], before: before[key] });
  const nameOf = (id: number) => contacts.find((one) => one.id === id)?.name ?? "";

  const sales = bills.filter(({ kind, cancelled, date }) => kind === "sale" && !cancelled && date.startsWith(now.month));
  const types = CUSTOMER_TYPES.map((name) => ({ name, amount: Math.round(sales.filter(({ contactId }) => contacts.find(({ id }) => id === contactId)?.type === name).reduce((sum, bill) => sum + totals(bill).taxable, 0)) }));
  const recent = billMoney(bills, contacts, payments, today()).filter(({ kind }) => kind === "sale").sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 5);
  const owing = contacts.filter(({ kind }) => kind === "customer").map((one) => ({ ...one, ...settle(one, bills, payments) })).filter(({ due }) => due).sort((a, b) => b.due - a.due).slice(0, 5);

  return (
    <>
      <FigureBanner
        slug="trading"
        startsNight={startsNight}
        figures={[figure("sales", "Sales", "good"), figure("purchases", "Purchases"), figure("margin", "Gross Profit", "good"), figure("received", "Received", "good"), figure("toReceive", "To Receive", "bad"), figure("toPay", "To Pay", "bad")]}
      />
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Monthly Sales Overview" action={<span className="text-xs text-ink-meta">Last 12 months</span>}>
          <div className="flex flex-1 flex-col px-5 pb-4">
            <TrendPlot format={rupees} points={months.map(({ month, sales }) => ({ label: monthName(month, { month: "short" }), title: monthName(month, { month: "long", year: "numeric" }), value: sales }))} />
            <ul className="sr-only">
              {months.map(({ month, sales }) => <li key={month}>{monthName(month, { month: "long" })}: {rupees(sales)}</li>)}
            </ul>
          </div>
        </Panel>
        <SplitPanel title="Sales by Customer Type" note="Sales this month" format={rupees} parts={types} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Table title="Recent Sales" href="/trading/sales" heads={["Invoice", "Customer", "Date", "Total", "Status"]} empty="No sales yet" rows={recent.map((bill) => ({ id: bill.id, cells: [<Link key="ref" href={`/trading/sales/${bill.id}`} className="text-primary-deep hover:underline">{billRef(bill)}</Link>, nameOf(bill.contactId), formatDate(bill.date, { day: "numeric", month: "short" }), rupees(bill.total), <BillBadge key="state" state={bill.state} />] }))} />
        <Table title="Highest Pending" href="/trading/customers" heads={["Customer", "Type", "City", "To receive"]} empty="Nothing is pending" rows={owing.map(({ id, name, type, city, due }) => ({ id, cells: [<Link key="name" href={`/trading/customers/${id}`} className="text-primary-deep hover:underline">{name}</Link>, type, city, rupees(due)] }))} />
      </div>
    </>
  );
}

const CELL = "px-3 first:pl-5 last:pr-5";
const AMOUNTS = ["Total", "To receive"];

function Table({ title, href, heads, rows, empty }: { title: string; href: string; heads: string[]; rows: { id: number; cells: React.ReactNode[] }[]; empty: string }) {
  const side = (i: number) => (AMOUNTS.includes(heads[i]) ? "text-right tabular-nums" : "");
  return (
    <Panel title={title} action={<Link href={href} className="text-[0.8125rem] font-medium text-primary-deep hover:underline">View all</Link>}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
        <table className="w-full text-left text-[0.8125rem] font-[450] whitespace-nowrap">
          <thead className="border-y border-line bg-thead text-xs text-ink-meta">
            <tr className="h-11">{heads.map((head, i) => <th key={head} scope="col" className={`${CELL} font-semibold ${side(i)}`}>{head}</th>)}</tr>
          </thead>
          <tbody>
            {!rows.length && <tr><td colSpan={heads.length} className="h-24 px-5 text-center text-ink-meta">{empty}</td></tr>}
            {rows.map(({ id, cells }) => (
              <tr key={id} className="h-13.5 border-b border-line transition-colors last:border-0 hover:bg-thead">
                {cells.map((cell, i) => (i ? <td key={i} className={`${CELL} max-w-56 truncate ${side(i)}`}>{cell}</td> : <th key={i} scope="row" className={`${CELL} max-w-56 truncate font-medium text-ink`}>{cell}</th>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
