import type { Metadata } from "next";
import { ReportsPage } from "@/modules/transport/reports/reports-page";

export const metadata: Metadata = { title: "Reports" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <ReportsPage view={typeof view === "string" ? view : "months"} />;
}
