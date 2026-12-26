import type { Metadata } from "next";
import { ExpensesPage } from "@/modules/transport/expenses/expenses-page";

export const metadata: Metadata = { title: "Expenses" };

export default function Page() {
  return <ExpensesPage />;
}
