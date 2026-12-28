import type { Metadata } from "next";
import { TopBar } from "@/components/layout/top-bar";
import { requireUser } from "@/lib/session";
import { ContentPage } from "@/modules/website/content-page";

export const metadata: Metadata = { title: "Website" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const user = await requireUser(); // sends staff to their own business
  const { view } = await searchParams;
  return (
    <div className="min-h-dvh bg-chrome">
      <TopBar current="/portal/website" user={user} />
      <main className="mx-auto max-w-[90rem] px-4 py-5 lg:px-7.5 lg:py-6.5">
        <ContentPage view={typeof view === "string" ? view : "contact"} />
      </main>
    </div>
  );
}
