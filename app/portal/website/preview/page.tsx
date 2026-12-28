import type { Metadata } from "next";
import { isNight } from "@/lib/night";
import { requireUser } from "@/lib/session";
import { findSite } from "@/lib/site";
import { SitePreview } from "@/modules/website/site-preview";

export const metadata: Metadata = { title: "Website preview" };

/** The website inside the editor, showing changes that are not saved yet. */
export default async function Page() {
  await requireUser();
  return <SitePreview startsNight={isNight(Date.now())} site={await findSite()} />;
}
