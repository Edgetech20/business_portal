import { text, type Errors } from "../contact.ts";
import { readPayment } from "../ledger/ledger.ts";

export const CATEGORIES = ["Office rent", "Salaries", "Electricity", "Phone and internet", "Stationery", "Travel and fuel", "Repairs", "Other"];

/** An office or running cost. Money paid to transporters is a payment, not an expense. */
export type Expense = { id: number; date: string; category: string; paidTo: string; amount: number; mode: string; reference: string; note: string };

export const expenseRef = (id: number) => `EX-${String(id).padStart(4, "0")}`;

export function readExpense(form: Record<string, string>, now: string) {
  const { payment, errors: found } = readPayment(form, Infinity, now); // the same checks on date and amount, with no limit
  const errors: Errors = { ...found };
  const expense = { ...payment, category: form.category ?? "", paidTo: text(form, "paidTo"), note: text(form, "note") };
  if (!CATEGORIES.includes(expense.category)) errors.category = "Choose a category.";
  else if (expense.category === "Other" && !expense.note) errors.note = "Enter what this was for.";
  return { expense, errors };
}
