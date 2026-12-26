import type { Metadata } from "next";
import { isNight } from "@/lib/night";
import { Overview } from "@/modules/transport/dashboard/overview";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return <Overview startsNight={isNight(Date.now())} />;
}
