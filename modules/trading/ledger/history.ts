import { bagsOf, totalOf, type Bill } from "../bills/bill.ts";
import { lotsOf, soldFrom } from "../bills/lots.ts";
import type { Lists } from "../lists.ts";
import { paymentsOn, type Payment } from "../payments/payment.ts";

export type Step = { id: number; date: string; what: "Bought" | "Paid" | "Sold" | "Received"; bill: Bill; /** On a bill: the goods that belong to this history. */ goods: string; payment?: Payment; billed: number; paid: number; /** Left to pay on the bill after this. */ left: number };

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
