"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { inputClass } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { formatDate, rupees } from "@/lib/format";
import { Cards } from "../../transport/ledger/cards";
import { today } from "../../transport/ledger/ledger";
import { daysOf, PERIODS, type Period } from "../../transport/reports/report";
import { useTrading } from "../store";
import { report } from "./report";

const VIEWS = { months: "By month", customers: "By customer", suppliers: "By supplier", products: "By product" };
const monthName = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });

const money = <Key extends string>(label: string, key: Key, strong = false): Column<{ id: number } & Record<Key, number>> => ({
  label,
  cell: (row) => <span className={strong ? "font-semibold text-ink" : ""}>{rupees(row[key])}</span>,
  value: (row) => row[key],
  compare: (a, b) => a[key] - b[key],
  right: true,
});
const count = <Key extends string>(label: string, key: Key): Column<{ id: number } & Record<Key, number>> => ({ ...money(label, key), cell: (row) => row[key].toLocaleString("en-IN") });

/** Overall figures for a period, then the same by month, customer, supplier or product. */
export function ReportsPage({ view }: { view: string }) {
  const lists = useTrading();
  const [{ from, to }, setDays] = useState(() => daysOf("month", today()));
  const found = report(lists, from, to);
  const { totals } = found;
  const period = (Object.keys(PERIODS) as Period[]).find((one) => {
    const days = daysOf(one, today());
    return days.from === from && days.to === to;
  });
  const current = view in VIEWS ? (view as keyof typeof VIEWS) : "months";
  const control = `${inputClass} border-field h-9.5!`;
  const customers = current === "customers";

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
          ["Sales", totals.sales, "Before GST"],
          ["Purchases", totals.purchases, "Before GST"],
          ["Gross profit", totals.margin, "Sales less purchases"],
          ["To receive", totals.toReceive, "As of today"],
          ["To pay", totals.toPay, "As of today"],
        ]}
      />
      <Tabs label="Report" current={current} tabs={VIEWS} href={(key) => `/trading/reports?view=${key}`} />
      {current === "months" && (
        <DataTable
          noun={["month", "months"]}
          icon="report"
          rows={found.months}
          columns={[
            { label: "Month", cell: ({ month }) => monthName(month), value: ({ month }) => monthName(month), compare: (a, b) => b.id - a.id },
            money("Sales", "sales"),
            money("Purchases", "purchases"),
            money("Gross profit", "margin", true),
            money("Received", "received"),
            money("Paid", "paid"),
          ]}
          name={({ month }) => monthName(month)}
          emptyHint="There are no bills or payments between these dates."
          exportName="trading-by-month"
        />
      )}
      {(customers || current === "suppliers") && (
        <DataTable
          key={current}
          noun={customers ? ["customer", "customers"] : ["supplier", "suppliers"]}
          icon={customers ? "people" : "building"}
          rows={found.contacts.filter(({ kind }) => kind === (customers ? "customer" : "supplier"))}
          columns={[
            { label: customers ? "Customer" : "Supplier", cell: ({ id, name }) => <Link href={`/trading/${current}/${id}`} className="text-primary-deep hover:underline">{name}</Link>, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
            ...(customers ? [{ label: "Type", cell: ({ type }: { type: string }) => type, value: ({ type }: { type: string }) => type }] : []),
            count("Bills", "bills"),
            count("Bags", "bags"),
            money("Billed with GST", "billed"),
            money(customers ? "Received" : "Paid", "paid"),
            money(customers ? "To receive as of today" : "To pay as of today", "due", true),
          ]}
          name={({ name }) => name}
          emptyHint="There are no bills or payments between these dates."
          search={{ hint: "Search name", text: ({ name }) => name }}
          exportName={`trading-by-${customers ? "customer" : "supplier"}`}
        />
      )}
      {current === "products" && (
        <DataTable
          noun={["product", "products"]}
          icon="product"
          rows={found.products}
          columns={[
            { label: "Product", cell: ({ name }) => name, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
            count("Bags bought", "boughtBags"),
            money("Purchases", "bought"),
            count("Bags sold", "soldBags"),
            money("Sales", "sold", true),
          ]}
          name={({ name }) => name}
          emptyHint="Nothing was bought or sold between these dates."
          exportName="trading-by-product"
        />
      )}
    </>
  );
}
