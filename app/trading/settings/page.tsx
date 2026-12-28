import type { Metadata } from "next";
import { SettingsPage } from "@/modules/trading/settings/settings-page";

export const metadata: Metadata = { title: "Settings" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <SettingsPage view={typeof view === "string" ? view : "profile"} />;
}
