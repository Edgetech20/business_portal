import type { Metadata } from "next";
import { TransportWhatsapp } from "@/modules/transport/whatsapp/page";

export const metadata: Metadata = { title: "WhatsApp" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <TransportWhatsapp view={typeof view === "string" ? view : "messages"} />;
}
