import type { Metadata } from "next";
import { connection } from "next/server";
import { isNight } from "@/lib/night";
import { findSite } from "@/lib/site";
import { Website } from "@/modules/website/website";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const { googleTitle: title, googleText: description } = (await findSite()).texts;
  return { title: { absolute: title }, description, robots: { index: true, follow: true }, openGraph: { title, description, siteName: "Joy Guru Transport", locale: "en_IN", type: "website" } };
}

/** The public website. The portal is at /portal. */
export default async function WebsitePage() {
  await connection(); // Renders on each visit, so day or night is right from the first moment
  return <Website startsNight={isNight(Date.now())} site={await findSite()} />;
}
