import type { Metadata } from "next";
import { BillPage } from "@/modules/trading/bills/bills";

export const metadata: Metadata = { title: "Sales" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <BillPage kind="sale" id={Number((await params).id)} />;
}
