import type { Metadata } from "next";
import { TABS, type Tab } from "@/modules/transport/bookings/booking";
import { BookingPage } from "@/modules/transport/bookings/booking-page";

export const metadata: Metadata = { title: "Transport Booking" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string | string[] }> }) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  return <BookingPage id={Number(id)} tab={typeof tab === "string" && Object.hasOwn(TABS, tab) ? (tab as Tab) : "overview"} />;
}
