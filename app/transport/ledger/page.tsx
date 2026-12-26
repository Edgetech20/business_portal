import type { Metadata } from "next";
import { LedgerPage } from "@/modules/transport/ledger/ledger-page";

export const metadata: Metadata = { title: "Brokerage Ledger" };

export default function Page() {
  return <LedgerPage />;
}
