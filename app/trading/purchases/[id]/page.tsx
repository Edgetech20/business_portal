import type { Metadata } from "next";
import { BillPage } from "@/modules/trading/bills/bills";

export const metadata: Metadata = { title: "Purchases" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <BillPage kind="purchase" id={Number((await params).id)} />;
}
