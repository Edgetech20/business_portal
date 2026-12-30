"use client";

import Link from "next/link";
import { FigureBanner, type Figure } from "@/components/brand/figure-banner";
import { Icon } from "@/components/ui/icon";
import { Panel } from "@/components/ui/panel";
import { formatDate, rupees } from "@/lib/format";
import { canReverse, partyNames, paymentRef, today, tripRef, type Trip } from "../ledger/ledger";
import { TripBadge } from "../ledger/trip-badge";
import { lastMonths } from "../reports/report";
import { isNew } from "../requests/request";
import { useTransport } from "../store";
import { SplitPanel } from "./split-panel";
import { TrendPlot } from "./trend-plot";

const monthName = (month: string, options: Intl.DateTimeFormatOptions) => formatDate(`${month}-01`, options);

type Entry = { ref: string; name: string; date: string; amount: number; status: Trip["status"] };

export function Overview({ startsNight }: { startsNight: boolean }) {
  const lists = useTransport();
  const { parties, transporters, trips, payments } = lists;
  const waiting = [...lists.requests, ...lists.offers].filter(isNew).length;
  const months = lastMonths(lists, today());
  const [before, now] = months.slice(-2);

  const status = (["Completed", "In transit", "Pending"] as const).map((name) => ({ name, amount: trips.filter((trip) => trip.status === name && trip.date.startsWith(now.month)).length }));
  const newest = (a: { id: number; date: string }, b: { id: number; date: string }) => b.date.localeCompare(a.date) || b.id - a.id;
  const bookings = trips.toSorted(newest).slice(0, 5).map((trip): Entry => ({ ref: tripRef(trip.id), name: partyNames(trip, parties), date: trip.date, amount: trip.brokerage, status: trip.status }));
  const received = payments
    .filter((one) => canReverse(one, payments))
    .toSorted(newest)
    .slice(0, 5)
    .map(({ id, date, transporterId, amount }): Entry => ({ ref: paymentRef(id), name: transporters.find((one) => one.id === transporterId)?.name ?? "", date, amount, status: "Completed" }));

  const figure = (key: Exclude<keyof typeof now, "month">, label: string, rise: Figure["rise"], format = rupees): Figure => ({ label, rise, format, now: now[key], before: before[key] });
  const figures = [
    figure("trips", "Total Trips", "good", String),
    figure("brokerage", "Brokerage Earned", "good"),
    figure("received", "Brokerage Received", "good"),
    figure("due", "Brokerage Due", "bad"),
    figure("expenses", "Monthly Expenses", "bad"),
    figure("profit", "Net Profit", "good"),
  ];

  return (
    <>
      {waiting > 0 && (
        <Link href="/transport/website-requests" className="mb-4 flex items-center gap-3 rounded-media bg-wait-soft px-5 py-3.5 text-body font-medium text-wait hover:underline">
          <Icon name="globe" />{waiting} new {waiting === 1 ? "request" : "requests"} from the website
        </Link>
      )}
      <FigureBanner slug="transport" startsNight={startsNight} figures={figures} />

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Monthly Brokerage Overview" action={<span className="text-xs text-ink-meta">Last 12 months</span>}>
          <div className="flex flex-1 flex-col px-5 pb-4">
            <TrendPlot
              format={rupees}
              points={months.map((month) => ({
                label: monthName(month.month, { month: "short" }),
                title: monthName(month.month, { month: "long", year: "numeric" }),
                value: month.brokerage,
              }))}
            />
            <ul className="sr-only">
              {months.map((month) => <li key={month.month}>{monthName(month.month, { month: "long" })}: {rupees(month.brokerage)}</li>)}
            </ul>
          </div>
        </Panel>
        <SplitPanel title="Trip Status" note="Trips this month" format={String} parts={status} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Recent title="Recent Transport Bookings" who="Party" href="/transport/transport-bookings" entries={bookings} empty="No bookings yet" />
        <Recent title="Recent Brokerage Received" who="Transporter" href="/transport/payments" entries={received} empty="No payments yet" />
      </div>
    </>
  );
}

const CELL = "px-3 first:pl-5 last:pr-5";

function Recent({ title, who, href, entries, empty }: { title: string; who: string; href: string; entries: Entry[]; empty: string }) {
  return (
    <Panel title={title} action={<Link href={href} className="text-[0.8125rem] font-medium text-primary-deep hover:underline">View all</Link>}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
        <table className="w-full text-left text-[0.8125rem] font-[450] whitespace-nowrap">
          <thead className="border-y border-line bg-thead text-xs text-ink-meta">
            <tr className="h-11">
              <th scope="col" className={`${CELL} font-semibold`}>Reference</th>
              <th scope="col" className={`${CELL} font-semibold`}>{who}</th>
              <th scope="col" className={`${CELL} font-semibold`}>Date</th>
              <th scope="col" className={`${CELL} text-right font-semibold`}>Brokerage</th>
              <th scope="col" className={`${CELL} font-semibold`}>Status</th>
            </tr>
          </thead>
          <tbody>
            {!entries.length && <tr><td colSpan={5} className="h-24 px-5 text-center text-ink-meta">{empty}</td></tr>}
            {entries.map(({ ref, name, date, amount, status }) => (
              <tr key={ref} className="h-13.5 border-b border-line transition-colors last:border-0 hover:bg-thead">
                <th scope="row" className={`${CELL} font-medium text-ink`}>{ref}</th>
                <td className={CELL}>{name}</td>
                <td className={`${CELL} text-ink-meta`}>{formatDate(date, { day: "numeric", month: "short" })}</td>
                <td className={`${CELL} text-right font-medium text-ink tabular-nums`}>{amount ? rupees(amount) : "–"}</td>
                <td className={CELL}><TripBadge status={status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
