import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-page">Reset password</h1>
      <p className="mt-3 text-balance text-body text-ink-meta">Enter your email or username and we will email you a reset link.</p>
      <ForgotForm />
      <Link href="/login" className="mt-5 inline-block text-cell text-primary hover:underline">
        Back to log in
      </Link>
    </>
  );
}
