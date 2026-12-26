import type { Metadata } from "next";
import { ContactList } from "@/modules/transport/contacts";

export const metadata: Metadata = { title: "Transporters" };

export default function Page() {
  return <ContactList side="transporter" />;
}
