"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

/** UI stub: sending a reset link needs user accounts and an email service. */
export function ForgotForm() {
  const [error, setError] = useState<string>();
  const [submitted, setSubmitted] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.querySelector("input")!;
    const empty = !input.value.trim();
    setError(empty ? "Enter your email or username." : undefined);
    setSubmitted(!empty);
    if (empty) input.focus();
  }

  return (
    <form onSubmit={onSubmit} method="post" noValidate className="mt-6 space-y-5">
      <div role="alert">
        {submitted && (
          <p className="rounded-control border border-primary bg-band-blue px-4 py-3 text-cell text-primary-deep">
            Reset emails are not connected yet, so nothing was sent.
          </p>
        )}
      </div>
      <Field
        id="identifier"
        name="identifier"
        label="Email or username"
        icon="user"
        autoFocus
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        error={error}
        onChange={() => setError(undefined)}
      />
      <Button type="submit" className="w-full">
        Send reset link
      </Button>
    </form>
  );
}
