import type { Metadata } from "next";
import { WhatsappPage } from "@/modules/transport/whatsapp/whatsapp-page";

export const metadata: Metadata = { title: "WhatsApp" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <WhatsappPage view={typeof view === "string" ? view : "messages"} />;
}
