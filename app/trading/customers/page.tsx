import type { Metadata } from "next";
import { ContactList } from "@/modules/trading/contacts/contacts";

export const metadata: Metadata = { title: "Customers" };

export default function Page() {
  return <ContactList side="customer" />;
}
