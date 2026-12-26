export type SignInResult = { redirectTo: string } | { message: string };

/** Checks the login with the backend, which sets the session cookie. */
export async function signIn(identifier: string, password: string): Promise<SignInResult> {
  const response = await fetch("/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identifier, password }) });
  const reply = await response.json();
  return response.ok ? { redirectTo: reply.home } : { message: reply.message };
}
