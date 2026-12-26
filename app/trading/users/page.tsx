import type { Metadata } from "next";
import { UsersPage } from "@/modules/account/users-page";

export const metadata: Metadata = { title: "Users & Roles" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  return <UsersPage view={(await searchParams).view} />;
}
