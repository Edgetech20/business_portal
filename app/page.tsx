import type { Metadata } from "next";
import { connection } from "next/server";
import { isNight } from "@/lib/night";
import { Website } from "@/modules/website/website";

const title = "Joy Guru Transport, Burdwan: lorry booking for your load";
const description = "Tell us the pickup, the drop, the goods and the weight. Joy Guru Transport in Burdwan, West Bengal, books the right lorry for it.";

export const metadata: Metadata = { title: { absolute: title }, description, robots: { index: true, follow: true }, openGraph: { title, description, siteName: "Joy Guru Transport", locale: "en_IN", type: "website" } };

/** The public website. On the portal's address, next.config.ts sends "/" to the login instead. */
export default async function WebsitePage() {
  await connection(); // Renders on each visit, so day or night is right from the first moment
  return <Website startsNight={isNight(Date.now())} />;
}
