import type { Metadata } from "next";
import { ContactPage } from "@/modules/transport/contacts";

export const metadata: Metadata = { title: "Party" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ContactPage side="party" id={Number((await params).id)} />;
}
