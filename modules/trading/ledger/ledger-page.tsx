"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, DataTable, type Column } from "@/components/ui/data-table";
import { Dialog, Facts } from "@/components/ui/dialog";
import { Tabs } from "@/components/ui/tabs";
import { rupees } from "@/lib/format";
import { today } from "../../transport/ledger/ledger";
import { shortDate, TwoLines } from "../../transport/ledger/ledger-page";
import { bagsOf, billRef, cycleOf, type Bill } from "../bills/bill";
import { BillBadge } from "../bills/bills";
import { two } from "../bills/invoice";
import { dealsOf, saleLines, type Deal } from "../bills/lots";
import { billMoney, receiptRef, type BillMoney } from "../payments/payment";
import { useTrading } from "../store";
import { cyclesOf, historyOf, type Cycle } from "./history";

type Row = Deal<BillMoney>;
const LINK = "text-primary-deep hover:underline";
const rate = (amount: number) => `₹${two.format(amount)}`;
/** Whether a bill is paid, and what is left on all of it. */
const Money = ({ bill }: { bill: BillMoney }) => <><BillBadge state={bill.state} />{bill.pending > 0 && <span className="mt-0.5 block text-helper text-ink-meta">{rupees(bill.pending)} pending</span>}</>;
const moneyOf = (bill?: BillMoney) => (bill ? (bill.pending ? `${rupees(bill.pending)} pending` : bill.state) : "");

const Profit = ({ amount }: { amount: number }) => <span className={`font-semibold ${amount < 0 ? "text-danger" : "text-ink"}`}>{rupees(Math.round(amount))}</span>;

/** Columns shared with the Sold to list on a purchase. */
export const PROFIT: Column<Row> = { label: "Profit", cell: ({ sale, profit }) => (sale ? <Profit amount={profit} /> : "–"), value: ({ profit }) => profit, compare: (a, b) => a.profit - b.profit, right: true };
export const BAGS: Column<Row> = { label: "Bags", cell: ({ bags }) => bags.toLocaleString("en-IN"), value: ({ bags }) => bags, compare: (a, b) => a.bags - b.bags, right: true };
export const SOLD_AT: Column<Row> = { label: "Sold at", cell: ({ sale, rate: sold }) => (sale ? rate(sold) : "–"), value: ({ sale, rate: sold }) => (sale ? sold : ""), right: true };
export const RECEIVED: Column<Row> = { label: "Customer payment", cell: ({ sale }) => (sale ? <Money bill={sale} /> : "–"), value: ({ sale }) => moneyOf(sale) };
export const soldTo = (nameOf: (bill: BillMoney) => string): Column<Row> => ({
  label: "Sold to",
  cell: ({ sale }) => (sale ? <TwoLines top={nameOf(sale)} below={<><Link href={`/trading/sales/${sale.id}`} className={LINK}>{billRef(sale)}</Link>, {shortDate(sale.date)}</>} /> : <span className="font-medium text-wait">Not sold yet</span>),
  value: ({ sale }) => (sale ? `${nameOf(sale)}, ${billRef(sale)}` : "Not sold yet"),
});

const VIEWS = { main: "Main Ledger", purchases: "Purchase Ledger", sales: "Sales Ledger" };
const PAGES = { sale: "/trading/sales", purchase: "/trading/purchases" };
const CYCLE = { "To sell": "wait", "Payment pending": "info", Complete: "ok", "No purchase": "neutral" } as const;
const productsOf = ({ items }: BillMoney) => [...new Set(items.map(({ name }) => name))].join(", ");
const NONE = <span className="text-ink-meta">Not chosen</span>;

/** Every cycle from purchase to the last payment, then each side with where the goods came from or went. A bill opens its full history. */
export function LedgerPage({ view }: { view: string }) {
  const { bills, contacts, payments } = useTrading();
  const [open, setOpen] = useState<BillMoney | null>(null);
  const all = billMoney(bills, contacts, payments, today()).filter(({ cancelled }) => !cancelled);
  const current = view in VIEWS ? (view as keyof typeof VIEWS) : "main";
  const nameOf = ({ contactId }: BillMoney) => contacts.find(({ id }) => id === contactId)!.name;
  const refOf = (bill: BillMoney) => <TwoLines top={<button type="button" onClick={() => setOpen(bill)} className={LINK}>{billRef(bill)}</button>} below={[shortDate(bill.date), cycleOf(bill)].filter(Boolean).join(", ")} />;
  const amount = (label: string, of: (cycle: Cycle) => number, strong = ""): Column<Cycle> => ({ label, cell: (row) => (of(row) ? <span className={strong}>{rupees(of(row))}</span> : "–"), value: of, compare: (a, b) => of(a) - of(b), right: true });

  return (
    <>
      <Tabs label="Ledger" current={current} tabs={VIEWS} href={(key) => (key === "main" ? "/trading/ledger" : `/trading/ledger?view=${key}`)} />
      {current === "main" && (
        <DataTable
          key="main"
          noun={["cycle", "cycles"]}
          icon="ledger"
          rows={cyclesOf(all)}
          columns={[
            { label: "Cycle", cell: ({ bill, purchase }) => <TwoLines top={<button type="button" onClick={() => setOpen(bill)} className={LINK}>{purchase ? cycleOf(purchase) : "No cycle"}</button>} below={shortDate(bill.date)} />, value: ({ purchase }) => (purchase ? cycleOf(purchase) : "No cycle"), compare: (a, b) => b.bill.date.localeCompare(a.bill.date) || b.id - a.id },
            { label: "Bought from", cell: ({ bill, purchase }) => <TwoLines top={purchase ? nameOf(purchase) : NONE} below={productsOf(bill)} />, value: ({ bill, purchase }) => `${purchase ? nameOf(purchase) : "Not chosen"}, ${productsOf(bill)}` },
            amount("Purchase", ({ purchase }) => purchase?.total ?? 0),
            amount("To pay", ({ purchase }) => purchase?.pending ?? 0, "font-semibold text-wait"),
            { label: "Sold to", cell: ({ sales }) => (sales.length ? <TwoLines top={listed(sales.map(nameOf))} below={sales.length > 1 ? `${sales.length} invoices` : billRef(sales[0])} /> : <span className="font-medium text-wait">Not sold yet</span>), value: ({ sales }) => (sales.length ? `${listed(sales.map(nameOf))}, ${listed(sales.map(billRef))}` : "Not sold yet") },
            { label: "Bags sold", cell: ({ sold, bags }) => `${sold.toLocaleString("en-IN")} of ${bags.toLocaleString("en-IN")}`, value: ({ sold, bags }) => `${sold} of ${bags}`, right: true },
            amount("Sale", ({ sale }) => sale),
            amount("To receive", ({ receive }) => receive, "font-semibold text-wait"),
            { label: "Profit", cell: ({ purchase, sold, profit }) => (purchase && sold ? <Profit amount={profit} /> : "–"), value: ({ purchase, sold, profit }) => (purchase && sold ? profit : ""), compare: (a, b) => a.profit - b.profit, right: true },
            { label: "Status", cell: ({ state }) => <Badge tone={CYCLE[state]}>{state}</Badge>, value: ({ state }) => state },
          ]}
          name={({ bill }) => cycleOf(bill) || billRef(bill)}
          emptyHint="Each purchase appears here with its sales and payments."
          search={{ hint: "Search cycle, bill, name or product", text: ({ bill, sales }) => [bill, ...sales].map((one) => [cycleOf(one), billRef(one), one.number, nameOf(one), productsOf(one), one.vehicle].join(" ")).join(" ") }}
          filter={{ label: "All cycles", options: [...Object.keys(CYCLE).map((state): [string, string] => [state, state]), ["pay", "Supplier payment pending"], ["receive", "Customer payment pending"]], match: ({ state, purchase, receive }, choice) => (choice === "pay" ? Boolean(purchase?.pending) : choice === "receive" ? receive > 0 : state === choice) }}
          date={({ bill }) => bill.date}
          exportName="ledger"
          view={({ bill }) => setOpen(bill)}
        />
      )}
      {current === "purchases" && (
        <DataTable
          key="purchases"
          noun={["entry", "entries"]}
          icon="ledger"
          rows={dealsOf(all)}
          columns={[
            { label: "Purchase", cell: ({ lot }) => refOf(lot.purchase), value: ({ lot }) => billRef(lot.purchase), compare: (a, b) => a.id - b.id },
            { label: "Bought from", cell: ({ lot }) => <TwoLines top={nameOf(lot.purchase)} below={lot.name} />, value: ({ lot }) => `${nameOf(lot.purchase)}, ${lot.name}`, compare: (a, b) => nameOf(a.lot.purchase).localeCompare(nameOf(b.lot.purchase)) },
            BAGS,
            { label: "Bought at", cell: ({ lot }) => rate(lot.rate), value: ({ lot }) => lot.rate, right: true },
            { label: "Supplier payment", cell: ({ lot }) => <Money bill={lot.purchase} />, value: ({ lot }) => moneyOf(lot.purchase) },
            soldTo(nameOf),
            SOLD_AT,
            PROFIT,
            RECEIVED,
          ]}
          name={({ id, lot, sale }) => `${billRef(lot.purchase)}, ${sale ? billRef(sale) : "not sold"}, ${id}`}
          emptyHint="Purchases appear here with who they were sold to."
          search={{ hint: "Search supplier, customer or bill", text: ({ lot, sale }) => [billRef(lot.purchase), cycleOf(lot.purchase), lot.purchase.number, nameOf(lot.purchase), lot.name, sale ? `${billRef(sale)} ${nameOf(sale)}` : "not sold yet"].join(" ") }}
          filter={{ label: "All entries", options: [["sold", "Sold"], ["left", "Not sold yet"], ["receive", "Customer payment pending"], ["pay", "Supplier payment pending"]], match: ({ sale, lot }, choice) => (choice === "sold" ? Boolean(sale) : choice === "left" ? !sale : choice === "pay" ? lot.purchase.pending > 0 : Boolean(sale?.pending)) }}
          date={({ lot }) => lot.purchase.date}
          exportName="purchase-ledger"
        />
      )}
      {current === "sales" && (
        <DataTable
          key="sales"
          noun={["entry", "entries"]}
          icon="ledger"
          rows={saleLines(all)}
          columns={[
            { label: "Sale", cell: ({ sale }) => refOf(sale), value: ({ sale }) => billRef(sale), compare: (a, b) => a.id - b.id },
            { label: "Sold to", cell: ({ sale, item }) => <TwoLines top={nameOf(sale)} below={item.name} />, value: ({ sale, item }) => `${nameOf(sale)}, ${item.name}`, compare: (a, b) => nameOf(a.sale).localeCompare(nameOf(b.sale)) },
            { label: "Bags", cell: ({ item }) => item.bags.toLocaleString("en-IN"), value: ({ item }) => item.bags, compare: (a, b) => a.item.bags - b.item.bags, right: true },
            { label: "Sold at", cell: ({ item }) => rate(item.rate), value: ({ item }) => item.rate, right: true },
            { label: "Customer payment", cell: ({ sale }) => <Money bill={sale} />, value: ({ sale }) => moneyOf(sale) },
            { label: "Bought from", cell: ({ lot }) => (lot ? <TwoLines top={nameOf(lot.purchase)} below={`${billRef(lot.purchase)}, ${shortDate(lot.purchase.date)}`} /> : NONE), value: ({ lot }) => (lot ? `${nameOf(lot.purchase)}, ${billRef(lot.purchase)}` : "Not chosen") },
            { label: "Bought at", cell: ({ lot }) => (lot ? rate(lot.rate) : "–"), value: ({ lot }) => lot?.rate ?? "", right: true },
            { label: "Profit", cell: ({ lot, profit }) => (lot ? <Profit amount={profit} /> : "–"), value: ({ lot, profit }) => (lot ? profit : ""), compare: (a, b) => a.profit - b.profit, right: true },
            { label: "Supplier payment", cell: ({ lot }) => (lot ? <Money bill={lot.purchase} /> : "–"), value: ({ lot }) => moneyOf(lot?.purchase) },
          ]}
          name={({ id, sale }) => `${billRef(sale)}, ${id}`}
          emptyHint="Sales appear here with where the bags were bought."
          search={{ hint: "Search customer, supplier or bill", text: ({ sale, item, lot }) => [billRef(sale), cycleOf(sale), nameOf(sale), item.name, lot ? `${billRef(lot.purchase)} ${nameOf(lot.purchase)}` : "not chosen"].join(" ") }}
          filter={{ label: "All entries", options: [["receive", "Customer payment pending"], ["pay", "Supplier payment pending"], ["unlinked", "Purchase not chosen"]], match: ({ sale, lot }, choice) => (choice === "receive" ? sale.pending > 0 : choice === "unlinked" ? !lot : Boolean(lot?.purchase.pending)) }}
          date={({ sale }) => sale.date}
          exportName="sales-ledger"
        />
      )}
      {open && <History bill={open} all={all} onClose={() => setOpen(null)} />}
    </>
  );
}

const STEPS = { Bought: "neutral", Sold: "info", Paid: "ok", Received: "ok" } as const;
const listed = (names: string[]) => [...new Set(names)].join(", ");

/** Where the goods on one bill came from and went, at what price, with every payment on both sides. */
function History({ bill, all, onClose }: { bill: BillMoney; all: BillMoney[]; onClose: () => void }) {
  const lists = useTrading();
  const nameOf = ({ contactId }: Bill) => lists.contacts.find(({ id }) => id === contactId)!.name;
  const bought = bill.kind === "purchase";
  const deals = dealsOf(all).filter(({ lot, sale }) => (bought ? lot.purchase.id === bill.id : sale?.id === bill.id));
  const sold = deals.filter(({ sale }) => sale);
  const profit = sold.reduce((sum, one) => sum + one.profit, 0);
  const others = [...new Set(bought ? sold.map(({ sale }) => sale!) : deals.map(({ lot }) => lot.purchase))];
  const pending = others.reduce((sum, one) => sum + one.pending, 0);
  const bags = bagsOf(bill);
  const soldBags = sold.reduce((sum, one) => sum + one.bags, 0);
  const rates = (list: number[]) => listed(list.map(rate));
  const people = listed(others.map(nameOf));
  const facts: [string, React.ReactNode][] = bought
    ? [
        ["Bought from", nameOf(bill)],
        ["Bought at", rates(deals.map(({ lot }) => lot.rate))],
        ["Bags bought", bags.toLocaleString("en-IN")],
        ["To pay supplier", rupees(bill.pending)],
        ["Sold to", people || "Not sold yet"],
        ["Sold at", rates(sold.map((one) => one.rate))],
        ["Bags sold", `${soldBags.toLocaleString("en-IN")}, ${(bags - soldBags).toLocaleString("en-IN")} left`],
        ["To receive from customers", others.length ? rupees(pending) : ""],
      ]
    : [
        ["Bought from", people || "Not chosen"],
        ["Bought at", rates(deals.map(({ lot }) => lot.rate))],
        ["Bags sold", bags.toLocaleString("en-IN")],
        ["To pay supplier", others.length ? rupees(pending) : ""],
        ["Sold to", nameOf(bill)],
        ["Sold at", rates(bill.items.map((item) => item.rate))],
        ["Bill value", rupees(bill.total)],
        ["To receive from customer", rupees(bill.pending)],
      ];
  return (
    <Dialog title={bought ? `Cycle ${cycleOf(bill)}, ${billRef(bill)}` : `Sale history, ${billRef(bill)}${cycleOf(bill) && `, cycle ${cycleOf(bill)}`}`} size="wide" onClose={onClose}>
      {() => (
        <div className="overflow-y-auto">
          <div className="border-b border-line px-5 py-5 sm:px-6"><Facts className="grid-cols-2 sm:grid-cols-4" facts={[...facts, ["Profit", sold.length ? <Profit key="profit" amount={profit} /> : ""]]} /></div>
          <DataTable
            noun={["entry", "entries"]}
            icon="ledger"
            rows={historyOf(bill, lists)}
            columns={[
              { label: "Date", cell: ({ date }) => shortDate(date), value: ({ date }) => date },
              { label: "Entry", cell: ({ what }) => <Badge tone={STEPS[what]}>{what}</Badge>, value: ({ what }) => what },
              { label: "Name", cell: ({ bill: one }) => <TwoLines top={nameOf(one)} below={<Link href={`${PAGES[one.kind]}/${one.id}`} className={LINK}>{billRef(one)}</Link>} />, value: ({ bill: one }) => nameOf(one) },
              { label: "Details", cell: ({ goods, payment }) => <span className="block min-w-44 whitespace-normal">{payment ? [receiptRef(payment.id), payment.mode, payment.reference].filter(Boolean).join(", ") : goods}</span>, value: ({ goods }) => goods },
              { label: "Bill amount", cell: ({ billed }) => (billed ? rupees(billed) : ""), value: ({ billed }) => billed, right: true },
              { label: "Payment", cell: ({ paid }) => (paid ? <span className="font-medium text-ok">{rupees(paid)}</span> : ""), value: ({ paid }) => paid, right: true },
              { label: "Pending on bill", cell: ({ left }) => <span className="font-semibold text-ink">{rupees(left)}</span>, value: ({ left }) => left, right: true },
            ]}
            name={({ id }) => String(id)}
            emptyHint=""
          />
        </div>
      )}
    </Dialog>
  );
}
