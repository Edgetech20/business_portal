import { cookies } from "next/headers";
import { askBackend } from "@/lib/session";

export async function POST() {
  await askBackend("/session", "DELETE");
  (await cookies()).delete("joy_guru_session"); // even when the backend cannot be reached
  return new Response(null, { status: 303, headers: { location: "/login" } });
}
