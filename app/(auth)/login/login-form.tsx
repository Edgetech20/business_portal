"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { signIn } from "@/lib/auth";

type Errors = { identifier?: string; password?: string };

export function LoginForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState("");
  const [pending, setPending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const identifier = String(data.get("identifier")).trim();
    const password = String(data.get("password"));

    setBanner("");
    const focus = (name: string) => form.querySelector<HTMLInputElement>(`[name=${name}]`)?.focus();
    const missing: Errors = { ...(!identifier && { identifier: "Enter your email or username." }), ...(!password && { password: "Enter your password." }) };
    setErrors(missing);
    if (missing.identifier || missing.password) return focus(missing.identifier ? "identifier" : "password");

    setPending(true);
    try {
      const result = await signIn(identifier, password);
      // A full page load, so nothing is left from whoever used this browser before
      if ("redirectTo" in result) {
        setLeaving(true); // the lorry drives off while the next page loads
        return window.location.assign(result.redirectTo);
      }
      setBanner(result.message);
      focus("password");
    } catch {
      setBanner("Could not reach the server. Check your internet connection and try again.");
    }
    setPending(false);
  }

  const trackCapsLock = (event: KeyboardEvent) => setCapsLock(event.getModifierState("CapsLock"));

  return (
    // method="post" keeps credentials out of the URL if submitted before JavaScript loads.
    <form onSubmit={onSubmit} method="post" noValidate data-leaving={leaving || undefined} className="mt-6 space-y-5">
      <div role="alert">
        {banner && (
          <p className="rounded-control border border-danger bg-danger-soft px-4 py-3 text-cell text-danger">{banner}</p>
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
        readOnly={pending}
        error={errors.identifier}
        onChange={() => setErrors((current) => ({ ...current, identifier: undefined }))}
      />
      <Field
        id="password"
        name="password"
        label="Password"
        icon="key"
        type={showPassword ? "text" : "password"}
        autoComplete="current-password"
        autoCapitalize="none"
        spellCheck={false}
        readOnly={pending}
        error={errors.password}
        hint={capsLock ? "Caps Lock is on." : undefined}
        onChange={() => setErrors((current) => ({ ...current, password: undefined }))}
        onKeyDown={trackCapsLock}
        onKeyUp={trackCapsLock}
        onBlur={() => setCapsLock(false)}
        trailing={
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="h-9 rounded-control px-3 text-cell font-medium text-primary transition-colors hover:bg-band-blue hover:text-primary-deep"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        }
      />
      <Button type="submit" loading={pending} loadingLabel="Logging in" className="w-full">
        Log in
      </Button>
    </form>
  );
}
