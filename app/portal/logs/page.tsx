import type { Metadata } from "next";
import { TopBar } from "@/components/layout/top-bar";
import { requireUser } from "@/lib/session";
import { LogsPage } from "@/modules/logs/logs-page";

export const metadata: Metadata = { title: "System Logs" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const user = await requireUser(); // sends staff to their own business
  const { view } = await searchParams;
  return (
    <div className="min-h-dvh bg-chrome">
      <TopBar current="/portal/logs" user={user} />
      <main className="mx-auto max-w-[90rem] px-4 py-5 lg:px-7.5 lg:py-6.5">
        <h1 className="text-page tracking-tight text-ink">System Logs</h1>
        <p className="mt-1 mb-5 text-cell text-ink-meta">Logins, changes, WhatsApp messages and errors in both businesses.</p>
        <LogsPage view={typeof view === "string" ? view : "all"} />
      </main>
    </div>
  );
}
