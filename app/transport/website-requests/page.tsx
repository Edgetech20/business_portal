import type { Metadata } from "next";
import { RequestsPage } from "@/modules/transport/requests/requests-page";

export const metadata: Metadata = { title: "Website Requests" };

export default function Page() {
  return <RequestsPage />;
}
