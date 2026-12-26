import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { ROLES } from "@/modules/account/user";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect(ROLES[user.role].home);
  return (
    <>
      <h1 className="text-page">Log in</h1>
      <LoginForm />
      <p className="mt-6 text-cell text-ink-meta">
        Forgot your password?{" "}
        <Link href="/forgot-password" className="text-primary hover:underline">
          Reset it here
        </Link>
      </p>
    </>
  );
}
