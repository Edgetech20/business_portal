import type { Metadata } from "next";
import { RatesPage } from "@/modules/transport/brokerage/rates-page";

export const metadata: Metadata = { title: "Brokerage Rates" };

export default function Page() {
  return <RatesPage />;
}
