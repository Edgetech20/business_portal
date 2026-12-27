import { cookies } from "next/headers";
import { endSession } from "@/lib/session";

export async function POST() {
  await endSession();
  (await cookies()).delete("joy_guru_session"); // even when the database cannot be reached
  return new Response(null, { status: 303, headers: { location: "/login" } });
}
