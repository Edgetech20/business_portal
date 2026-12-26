"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { inputClass } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { formatDate, rupees } from "@/lib/format";
import { Cards } from "../ledger/cards";
import { today } from "../ledger/ledger";
import { useTransport } from "../store";
import { daysOf, PERIODS, report, type Period } from "./report";

const VIEWS = { months: "By month", parties: "By party", transporters: "By transporter", expenses: "Expenses" };
const monthName = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });

/** A sortable column of rupees. */
const money = <Key extends string>(label: string, key: Key, strong = false): Column<{ id: number } & Record<Key, number>> => ({
  label,
  cell: (row) => <span className={strong ? "font-semibold text-ink" : ""}>{rupees(row[key])}</span>,
  value: (row) => row[key],
  compare: (a, b) => a[key] - b[key],
  right: true,
});
const count = <Key extends string>(label: string, key: Key): Column<{ id: number } & Record<Key, number>> => ({ ...money(label, key), cell: (row) => row[key] });

const nameColumn = (label: string, href: string): Column<{ id: number; name: string }> => ({
  label,
  cell: ({ id, name }) => <Link href={`${href}/${id}`} className="text-primary-deep hover:underline">{name}</Link>,
  value: ({ name }) => name,
  compare: (a, b) => a.name.localeCompare(b.name),
});

/** Overall figures for a period, then the same figures by month, party, transporter or type of expense. */
export function ReportsPage({ view }: { view: string }) {
  const lists = useTransport();
  const [{ from, to }, setDays] = useState(() => daysOf("month", today()));
  const found = report(lists, from, to);
  const { totals } = found;
  const period = (Object.keys(PERIODS) as Period[]).find((one) => {
    const days = daysOf(one, today());
    return days.from === from && days.to === to;
  });
  const current = view in VIEWS ? (view as keyof typeof VIEWS) : "months";
  const control = `${inputClass} border-field h-9.5!`;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2.5 text-cell text-ink-meta">
        <select value={period ?? ""} onChange={(event) => setDays(daysOf(event.target.value as Period, today()))} aria-label="Period" className={control}>
          {!period && <option value="" disabled>Chosen dates</option>}
          {Object.entries(PERIODS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <div className="flex items-center gap-2">
          <input type="date" value={from} max={to || undefined} onChange={(event) => setDays({ from: event.target.value, to })} aria-label="From date" className={`${control} w-36`} />
          to
          <input type="date" value={to} min={from || undefined} onChange={(event) => setDays({ from, to: event.target.value })} aria-label="To date" className={`${control} w-36`} />
        </div>
      </div>
      <Cards
        cards={[
          ["Brokerage", totals.brokerage, "Earned on booked lorries"],
          ["Received", totals.received, "In this period"],
          ["To receive", totals.due, "As of today"],
          ["Expenses", totals.expenses, "Office and running costs"],
          ["Net profit", totals.profit, "Brokerage less expenses"],
        ]}
      />
      <Tabs label="Report" current={current} tabs={VIEWS} href={(key) => `/transport/reports?view=${key}`} />
      {current === "months" && (
        <DataTable
          noun={["month", "months"]}
          icon="report"
          rows={found.months}
          columns={[
            { label: "Month", cell: ({ month }) => monthName(month), value: ({ month }) => monthName(month), compare: (a, b) => b.id - a.id },
            count("Trips", "trips"),
            money("Brokerage", "brokerage"),
            money("Received", "received"),
            money("Expenses", "expenses"),
            money("Net profit", "profit", true),
          ]}
          name={({ month }) => monthName(month)}
          emptyHint="There are no trips, payments or expenses between these dates."
          exportName="report-by-month"
        />
      )}
      {current === "parties" && (
        <DataTable
          key="party"
          noun={["party", "parties"]}
          icon="people"
          rows={found.parties}
          columns={[
            nameColumn("Party", "/transport/parties"),
            count("Trips", "trips"),
            { ...count("Weight", "tonnes"), cell: ({ tonnes }) => (tonnes ? `${tonnes} t` : "–") },
          ]}
          name={({ name }) => name}
          emptyHint="Nothing was booked between these dates."
          search={{ hint: "Search name", text: ({ name }) => name }}
          exportName="report-by-party"
        />
      )}
      {current === "transporters" && (
        <DataTable
          key="transporter"
          noun={["transporter", "transporters"]}
          icon="building"
          rows={found.transporters}
          columns={[
            nameColumn("Transporter", "/transport/ledger"),
            count("Trips", "trips"),
            money("Brokerage", "earned"),
            money("Received", "received"),
            money("To receive as of today", "due", true),
          ]}
          name={({ name }) => name}
          emptyHint="Nothing was booked or received between these dates."
          search={{ hint: "Search name", text: ({ name }) => name }}
          exportName="report-by-transporter"
        />
      )}
      {current === "expenses" && (
        <DataTable
          noun={["category", "categories"]}
          icon="expense"
          rows={found.categories}
          columns={[
            { label: "Category", cell: ({ category }) => category, value: ({ category }) => category, compare: (a, b) => a.category.localeCompare(b.category) },
            count("Entries", "entries"),
            money("Amount", "amount", true),
            { ...count("Share", "share"), cell: ({ share }) => `${share}%` },
          ]}
          name={({ category }) => category}
          emptyHint="There are no expenses between these dates."
          exportName="report-expenses"
        />
      )}
    </>
  );
}
