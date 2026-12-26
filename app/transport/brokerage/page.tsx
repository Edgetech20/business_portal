import type { Metadata } from "next";
import { BrokeragePage } from "@/modules/transport/brokerage/brokerage-page";

export const metadata: Metadata = { title: "Brokerage" };

export default function Page() {
  return <BrokeragePage />;
}
