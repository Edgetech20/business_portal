import type { Metadata } from "next";
import { PaymentsPage } from "@/modules/trading/payments/payments-page";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return <PaymentsPage />;
}
