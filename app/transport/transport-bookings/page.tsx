import type { Metadata } from "next";
import { BookingList } from "@/modules/transport/bookings/booking-list";

export const metadata: Metadata = { title: "Transport Bookings" };

export default function Page() {
  return <BookingList />;
}
