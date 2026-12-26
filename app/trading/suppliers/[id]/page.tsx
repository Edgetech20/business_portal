import type { Metadata } from "next";
import { ContactPage } from "@/modules/trading/contacts/contacts";

export const metadata: Metadata = { title: "Suppliers" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ContactPage side="supplier" id={Number((await params).id)} />;
}
