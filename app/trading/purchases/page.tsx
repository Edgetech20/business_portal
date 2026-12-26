import type { Metadata } from "next";
import { BillList } from "@/modules/trading/bills/bills";

export const metadata: Metadata = { title: "Purchases" };

export default function Page() {
  return <BillList kind="purchase" />;
}
