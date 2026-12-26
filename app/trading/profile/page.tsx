import type { Metadata } from "next";
import { ProfilePage } from "@/modules/account/profile-page";

export const metadata: Metadata = { title: "My Profile" };

export default function Page() {
  return <ProfilePage />;
}
