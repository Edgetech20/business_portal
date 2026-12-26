import type { Metadata } from "next";
import { ContactPage } from "@/modules/trading/contacts/contacts";

export const metadata: Metadata = { title: "Customers" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ContactPage side="customer" id={Number((await params).id)} />;
}
