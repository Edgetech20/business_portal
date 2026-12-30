import type { Bill, Item } from "./bill.ts";

/** One product on one purchase: what was bought, at what rate, and how many bags are not sold yet. */
export type Lot<One extends Bill = Bill> = { purchase: One; productId: number; name: string; bags: number; /** Rupees for a bag before GST and freight. The average when the bill has it at several rates. */ rate: number; left: number };
const round = (amount: number) => Math.round(amount * 100) / 100;

/** The sales that took bags from a purchase, line by line. */
export const soldFrom = <One extends Bill>(purchaseId: number, bills: One[]) =>
  bills.filter(({ kind, cancelled }) => kind === "sale" && !cancelled).flatMap((sale) => sale.items.filter((item) => item.purchaseId === purchaseId).map((item) => ({ sale, item })));

export function lotsOf<One extends Bill>(purchase: One, bills: One[]): Lot<One>[] {
  const sold = soldFrom(purchase.id, bills);
  return [...new Set(purchase.items.map(({ productId }) => productId))].map((productId) => {
    const own = purchase.items.filter((item) => item.productId === productId);
    const bags = own.reduce((sum, item) => sum + item.bags, 0);
    const taken = sold.reduce((sum, { item }) => sum + (item.productId === productId ? item.bags : 0), 0);
    return { purchase, productId, name: own[0].name, bags, rate: round(own.reduce((sum, item) => sum + item.bags * item.rate, 0) / bags), left: bags - taken };
  });
}

/** Bags bought from someone and sold to someone, with both rates. Without a sale, they are the bags not sold yet. */
export type Deal<One extends Bill = Bill> = { id: number; lot: Lot<One>; bags: number; sale?: One; rate: number; /** Before GST and freight. */ profit: number };
/** Every purchase with where it went, newest purchase first. */
export function dealsOf<One extends Bill>(bills: One[]): Deal<One>[] {
  return bills
    .filter(({ kind, cancelled }) => kind === "purchase" && !cancelled)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .flatMap((purchase) => {
      const sold = soldFrom(purchase.id, bills);
      return lotsOf(purchase, bills).flatMap((lot) => [
        ...sold.filter(({ item }) => item.productId === lot.productId).map(({ sale, item }) => ({ lot, sale, bags: item.bags, rate: item.rate, profit: round((item.rate - lot.rate) * item.bags) })),
        ...(lot.left > 0 ? [{ lot, bags: lot.left, rate: 0, profit: 0 }] : []),
      ]);
    })
    .map((deal, i) => ({ ...deal, id: i + 1 }));
}

/** One product on a sale, with the purchase it came from when that was chosen. */
export type SaleLine<One extends Bill = Bill> = { id: number; sale: One; item: Item; lot?: Lot<One>; profit: number };
/** Every sale line by line, newest first. */
export const saleLines = <One extends Bill>(bills: One[]): SaleLine<One>[] =>
  bills
    .filter(({ kind, cancelled }) => kind === "sale" && !cancelled)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .flatMap((sale) => sale.items.map((item) => {
      const purchase = bills.find(({ id }) => id === item.purchaseId);
      const lot = purchase && lotsOf(purchase, bills).find(({ productId }) => productId === item.productId);
      return { sale, item, lot, profit: lot ? round((item.rate - lot.rate) * item.bags) : 0 };
    }))
    .map((line, i) => ({ ...line, id: i + 1 }));
