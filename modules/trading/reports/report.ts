import { bagsOf, totalOf, totals } from "../bills/bill.ts";
import type { Lists } from "../lists.ts";
import { settle } from "../payments/payment.ts";

const sum = <Row>(rows: Row[], amount: (row: Row) => number) => rows.reduce((total, row) => total + amount(row), 0);

/**
 * What was sold, bought and paid between two dates. Sales and purchases are before GST, because the GST is not the business's own money.
 * What is due is always as of now, whatever the dates.
 */
export function report({ contacts, products, bills, payments }: Lists, from: string, to: string) {
  const inside = ({ date }: { date: string }) => (!from || date >= from) && (!to || date <= to);
  const billed = bills.filter((bill) => !bill.cancelled && inside(bill));
  const moved = payments.filter(inside);
  const customers = new Set(contacts.filter(({ kind }) => kind === "customer").map(({ id }) => id));

  const figures = (keep: (one: { date: string }) => boolean) => {
    const rows = billed.filter(keep);
    const worth = (kind: string) => Math.round(sum(rows.filter((one) => one.kind === kind), (bill) => totals(bill).taxable));
    const [sales, purchases] = [worth("sale"), worth("purchase")];
    const [received, paid] = [true, false].map((side) => sum(moved.filter((one) => keep(one) && customers.has(one.contactId) === side), ({ amount }) => amount));
    return { sales, purchases, margin: sales - purchases, received, paid };
  };

  const months = [...new Set([...billed, ...moved].map(({ date }) => date.slice(0, 7)))].map((month) => ({ id: Number(month.replace("-", "")), month, ...figures(({ date }) => date.startsWith(month)) }));

  const byContact = contacts
    .map((one) => {
      const own = billed.filter(({ contactId }) => contactId === one.id);
      const { due, advance } = settle(one, bills, payments);
      return { id: one.id, name: one.name, kind: one.kind, type: one.type, bills: own.length, bags: sum(own, bagsOf), billed: sum(own, totalOf), paid: sum(moved.filter(({ contactId }) => contactId === one.id), ({ amount }) => amount), due, advance };
    })
    .filter((one) => one.bills || one.paid || one.due || one.advance);

  const byProduct = products
    .map(({ id, name }) => {
      const side = (kind: string) => {
        const items = billed.filter((one) => one.kind === kind).flatMap(({ items }) => items).filter(({ productId }) => productId === id);
        return [sum(items, ({ bags }) => bags), Math.round(sum(items, ({ bags, rate }) => bags * rate))];
      };
      const [soldBags, sold] = side("sale");
      const [boughtBags, bought] = side("purchase");
      return { id, name, soldBags, sold, boughtBags, bought };
    })
    .filter(({ soldBags, boughtBags }) => soldBags || boughtBags);

  const dueFrom = (kind: string) => sum(byContact.filter((one) => one.kind === kind), ({ due }) => due);
  return { totals: { ...figures(() => true), toReceive: dueFrom("customer"), toPay: dueFrom("supplier") }, months, contacts: byContact, products: byProduct };
}

/** The last twelve months for the dashboard, oldest first, each with what was due when it ended. */
export function lastMonths(lists: Lists, now: string) {
  const [year, month] = now.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7)).map((name) => {
    const end = `${name}-31`;
    const then = { ...lists, bills: lists.bills.filter(({ date }) => date <= end), payments: lists.payments.filter(({ date }) => date <= end) };
    return { month: name, ...report(then, `${name}-01`, end).totals };
  });
}
