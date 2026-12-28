import type { Metadata } from "next";
import { TopBar } from "@/components/layout/top-bar";
import { requireUser } from "@/lib/session";
import { LogsPage } from "@/modules/logs/logs-page";

export const metadata: Metadata = { title: "System Logs" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const user = await requireUser(); // sends staff to their own business
  const { view } = await searchParams;
  return (
    <div className="flex min-h-dvh flex-col bg-chrome lg:h-dvh">
      <TopBar current="/portal/logs" user={user} />
      <LogsPage view={typeof view === "string" ? view : "all"} />
    </div>
  );
}
