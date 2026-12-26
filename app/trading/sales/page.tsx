import type { Metadata } from "next";
import { BillList } from "@/modules/trading/bills/bills";

export const metadata: Metadata = { title: "Sales" };

export default function Page() {
  return <BillList kind="sale" />;
}
