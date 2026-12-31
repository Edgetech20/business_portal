import { bagsOf, totalOf, type Bill } from "../bills/bill.ts";
import { dealsOf, lotsOf, soldFrom } from "../bills/lots.ts";
import type { Lists } from "../lists.ts";
import { paymentsOn, type BillMoney, type Payment } from "../payments/payment.ts";

export type Step = { id: number; date: string; what: "Bought" | "Paid" | "Sold" | "Received"; bill: Bill; /** On a bill: the goods that belong to this history. */ goods: string; payment?: Payment; billed: number; paid: number; /** Left to pay on the bill after this. */ left: number };

export type Cycle = {
  /** The purchase's id. For goods with no purchase chosen, the sale's. */
  id: number;
  bill: BillMoney;
  purchase?: BillMoney;
  sales: BillMoney[];
  bags: number;
  /** Bags sold. */
  sold: number;
  /** Rupees billed to customers for these goods, and what is still to come. A sale from several purchases is shared out by the value of its lines. */
  sale: number;
  receive: number;
  /** Before GST and freight. */
  profit: number;
  state: "To sell" | "Payment pending" | "Complete" | "No purchase";
};
/** One row for each purchase with every sale from it, then goods sold with no purchase chosen, newest first. Leave cancelled bills out. */
export function cyclesOf(bills: BillMoney[]): Cycle[] {
  const deals = dealsOf(bills);
  const sales = bills.filter(({ kind }) => kind === "sale");
  /** The part of these sales that came from one purchase, or from none. */
  const part = (list: BillMoney[], purchaseId?: number) => {
    const sums = { sold: 0, sale: 0, receive: 0 };
    for (const { items, total, pending } of list) {
      const own = items.filter((item) => item.purchaseId === purchaseId);
      const value = (lines: typeof items) => lines.reduce((sum, { bags, rate }) => sum + bags * rate, 0);
      const share = own.length === items.length ? 1 : value(own) / value(items);
      sums.sold += bagsOf({ items: own });
      sums.sale += Math.round(total * share);
      sums.receive += Math.round(pending * share);
    }
    return sums;
  };
  return bills
    .flatMap((bill): Cycle[] => {
      if (bill.kind === "sale") {
        const sums = part([bill]);
        return sums.sold ? [{ id: bill.id, bill, sales: [bill], bags: sums.sold, ...sums, profit: 0, state: "No purchase" }] : [];
      }
      const own = sales.filter(({ items }) => items.some(({ purchaseId }) => purchaseId === bill.id));
      const sums = part(own, bill.id);
      const bags = bagsOf(bill);
      const profit = deals.reduce((sum, deal) => sum + (deal.lot.purchase.id === bill.id ? deal.profit : 0), 0);
      return [{ id: bill.id, bill, purchase: bill, sales: own, bags, ...sums, profit, state: sums.sold < bags ? "To sell" : bill.pending || sums.receive ? "Payment pending" : "Complete" }];
    })
    .sort((a, b) => b.bill.date.localeCompare(a.bill.date) || b.id - a.id);
}

/** Everything that happened to the goods on one bill, oldest first: bought, sold, and each payment on both sides. */
export function historyOf(bill: Bill, { bills, contacts, payments }: Pick<Lists, "bills" | "contacts" | "payments">): Step[] {
  const sources = bill.items.flatMap(({ purchaseId }) => purchaseId ?? []);
  const others = bill.kind === "sale" ? bills.filter(({ id }) => sources.includes(id)) : [...new Set(soldFrom(bill.id, bills).map(({ sale }) => sale))];
  return [bill, ...others]
    .flatMap((one): Omit<Step, "id">[] => {
      // Only the lines that link the two bills. The amounts are always for the whole bill, as payments are
      const lines = one === bill ? one.items : one.kind === "sale" ? one.items.filter(({ purchaseId }) => purchaseId === bill.id) : bill.items.filter(({ purchaseId }) => purchaseId === one.id).map((item) => ({ ...item, rate: lotsOf(one, bills).find(({ productId }) => productId === item.productId)?.rate ?? 0 }));
      const [bags, all, total] = [bagsOf({ items: lines }), bagsOf(one), totalOf(one)];
      const goods = lines.map((line) => `${line.bags} bags ${line.name} at ₹${line.rate.toFixed(2)}`).join(", ") + (bags < all ? `, from a bill of ${all} bags` : "");
      const bought = one.kind === "purchase";
      const contact = contacts.find(({ id }) => id === one.contactId)!;
      return [
        { date: one.date, what: bought ? "Bought" : "Sold", bill: one, goods, billed: total, paid: 0, left: total },
        ...paymentsOn(one, contact, bills, payments).map(({ payment, used, left }): Omit<Step, "id"> => ({ date: payment.date, what: bought ? "Paid" : "Received", bill: one, goods: "", payment, billed: 0, paid: used, left })),
      ];
    })
    .sort((a, b) => a.date.localeCompare(b.date) || Number(Boolean(a.payment)) - Number(Boolean(b.payment)) || Number(a.bill.kind === "sale") - Number(b.bill.kind === "sale"))
    .map((step, i) => ({ ...step, id: i + 1 }));
}
