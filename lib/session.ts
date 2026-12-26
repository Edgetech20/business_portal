import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { canOpen, ROLES, type Account, type Business, type User } from "@/modules/account/user";

const API = `http://127.0.0.1:${process.env.API_PORT || 4000}/api`;
/** Passes the visitor's cookies on to the backend. For server code only. */
export const askBackend = async (path: string, method = "GET") => fetch(API + path, { method, cache: "no-store", headers: { cookie: (await cookies()).toString() } }).catch(() => null);

/** The person logged in, null when nobody is, or undefined when the backend cannot be reached. */
export async function currentUser(): Promise<User | null | undefined> {
  const response = await askBackend("/account");
  if (response?.status === 401) return null;
  return response?.ok ? ((await response.json()) as Account).me : undefined;
}

/** Sends visitors to the login, and staff to their own business. With no backend the page opens without any records. */
export async function requireUser(business?: Business) {
  const user = await currentUser();
  if (user === null) redirect("/login");
  if (user && (business ? !canOpen(user, business) : ROLES[user.role].home !== "/portal")) redirect(ROLES[user.role].home);
  return user;
}
