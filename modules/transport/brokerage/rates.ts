import { text, type Errors } from "../contact.ts";
import { TYRES } from "../transporters/transporter.ts";

/** Fixed brokerage for one trip of a lorry with this many tyres, carrying up to this many tonnes. */
export type Rate = { id: number; tyres: number; tonnes: number; amount: number };

/** The rate for a lorry: same tyres, and the smallest capacity that covers it. */
export const rateFor = ({ tyres, tonnes }: { tyres: number; tonnes: number }, rates: Rate[]) =>
  rates.filter((rate) => rate.tyres === tyres && rate.tonnes >= tonnes).toSorted((a, b) => a.tonnes - b.tonnes)[0] as Rate | undefined;

export function readRate(form: Record<string, string>, others: Rate[]) {
  const errors: Errors = {};
  const typed = text(form, "amount").replace(/[,\s]/g, "");
  const rate = { tyres: Number(form.tyres), tonnes: Number(text(form, "tonnes")), amount: Number(typed) };
  if (!TYRES.includes(rate.tyres)) errors.tyres = "Choose the number of tyres.";
  if (!(rate.tonnes > 0 && rate.tonnes <= 100)) errors.tonnes = "Enter the capacity in tonnes, up to 100.";
  else if (others.some(({ tyres, tonnes }) => tyres === rate.tyres && tonnes === rate.tonnes)) errors.tonnes = "There is already a rate for these tyres and this capacity.";
  if (!Number.isInteger(rate.amount) || rate.amount <= 0) errors.amount = "Enter a whole amount in rupees.";
  return { rate, errors };
}
