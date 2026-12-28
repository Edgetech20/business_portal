import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { logOut, whoIs } from "@/backend/src/account/session";
import { readAccount } from "@/backend/src/account/users";
import { Refused } from "@/backend/src/http";
import { database } from "@/backend/src/running";
import { canOpen, ROLES, type Business, type User } from "@/modules/account/user";

const asRequest = async () => ({ headers: { cookie: (await cookies()).toString(), "x-forwarded-for": (await headers()).get("x-forwarded-for") ?? undefined } });

/** The person logged in, null when nobody is, or undefined when the database cannot be reached. */
export async function currentUser(): Promise<User | null | undefined> {
  const request = await asRequest();
  const db = database();
  if (!db) return undefined;
  try {
    return (await readAccount(db, (await whoIs(db, request)).id)).me;
  } catch (error) {
    if (error instanceof Refused) return null;
    console.error(error);
    return undefined;
  }
}

/** Ends this browser's login in the database. */
export async function endSession() {
  const request = await asRequest();
  const db = database();
  if (db) await logOut(db, request).catch(console.error);
}

/** Sends visitors to the login, and staff to their own business. With no database the page opens without any records. */
export async function requireUser(business?: Business) {
  const user = await currentUser();
  if (user === null) redirect("/login");
  if (user && (business ? !canOpen(user, business) : ROLES[user.role].home !== "/portal")) redirect(ROLES[user.role].home);
  return user;
}
