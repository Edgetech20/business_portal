import type { Metadata } from "next";
import { LedgerPage } from "@/modules/trading/ledger/ledger-page";

export const metadata: Metadata = { title: "Ledger" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <LedgerPage view={typeof view === "string" ? view : "main"} />;
}
