import { checkPassword, isOwner, readProfile, readUser, type Account, type Role } from "../../../modules/account/user.ts";
import type { Prisma } from "../../generated/client.ts";
import { find, hasErrors, Refused, type Routes } from "../http.ts";
import { hash, matches } from "./passwords.ts";

/** Passwords never leave the backend. */
export async function readAccount(db: Prisma.TransactionClient, id: number): Promise<Account> {
  const rows = await db.user.findMany({ orderBy: { id: "asc" }, omit: { password: true, createdAt: true } });
  const users = rows.map((user) => ({ ...user, email: user.email ?? "", role: user.role as Role }));
  const me = users.find((user) => user.id === id && user.active);
  if (!me) throw new Refused(401, "Log in to continue.");
  return { me, users };
}

const select = { id: true };
const profile: Routes<Account> = {
  "PUT /profile": async ({ form, db, lists: { me, users } }) => {
    const { profile, errors } = readProfile(form, users.filter(({ id }) => id !== me.id));
    return hasErrors(errors) ? { errors } : db.user.update({ where: { id: me.id }, data: profile, select });
  },
  "PUT /profile/password": async ({ form, db, lists: { me }, session }) => {
    const { password } = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!(await matches(form.current ?? "", password))) return { errors: { current: "This is not your current password." } };
    const errors = checkPassword(form);
    if (hasErrors(errors)) return { errors };
    await db.session.deleteMany({ where: { userId: me.id, id: { not: session } } }); // logs out their other browsers
    return db.user.update({ where: { id: me.id }, data: { password: await hash(form.password) }, select });
  },
};

const users: Routes<Account> = {
  "POST /users": async ({ form, db, lists }) => {
    const { user, errors } = readUser(form, undefined, lists);
    return hasErrors(errors) ? { errors } : db.user.create({ data: { ...user, password: await hash(form.password) }, select });
  },
  "PUT /users/:id": async ({ ids: [id], form, db, lists }) => {
    const { user, errors } = readUser(form, find(lists.users, id), lists);
    if (id === lists.me.id && form.password) errors.password = "Change your own password on your profile.";
    if (hasErrors(errors)) return { errors };
    if (form.password || !user.active) await db.session.deleteMany({ where: { userId: id } });
    return db.user.update({ where: { id }, data: { ...user, ...(form.password && { password: await hash(form.password) }) }, select });
  },
  "DELETE /users/:id": async ({ ids: [id], db, lists: { me, users } }) => {
    find(users, id);
    if (id === me.id) throw new Refused(409, "This is your own account, so you cannot delete it.");
    return db.user.delete({ where: { id }, select });
  },
};

const ownerOnly = Object.entries(users).map(([route, run]): [string, typeof run] => [route, async (call) => {
  if (!isOwner(call.lists.me)) throw new Refused(403, "Only the owner can manage users.");
  return run(call);
}]);
export const account: Routes<Account> = { ...profile, ...Object.fromEntries(ownerOnly) };
