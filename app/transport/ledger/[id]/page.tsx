import type { Metadata } from "next";
import { StatementPage } from "@/modules/transport/ledger/statement-page";

export const metadata: Metadata = { title: "Brokerage Ledger" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <StatementPage id={Number((await params).id)} />;
}
