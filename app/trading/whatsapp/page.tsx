import type { Metadata } from "next";
import { TradingWhatsapp } from "@/modules/trading/whatsapp/page";

export const metadata: Metadata = { title: "WhatsApp" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <TradingWhatsapp view={typeof view === "string" ? view : "messages"} />;
}
