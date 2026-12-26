import type { Metadata } from "next";
import { ContactList } from "@/modules/transport/contacts";

export const metadata: Metadata = { title: "Parties" };

export default function Page() {
  return <ContactList side="party" />;
}
