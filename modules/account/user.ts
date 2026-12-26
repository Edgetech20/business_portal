import { readPhone, text, type Errors } from "../transport/contact.ts";

/** Fixed roles, and what each may open. `home` is where they land after logging in. */
export const ROLES = {
  SUPER_ADMIN: { name: "Owner", access: ["Transport", "Trading", "Users & Roles"], home: "/portal" },
  TRANSPORT_STAFF: { name: "Transport staff", access: ["Transport"], home: "/transport/dashboard" },
  TRADING_STAFF: { name: "Trading staff", access: ["Trading"], home: "/trading/purchases" },
};
export type Role = keyof typeof ROLES;

export type User = { id: number; name: string; username: string; email: string; phone: string; role: Role; active: boolean };
/** `me` is the person using the portal. */
export type Account = { me: User; users: User[] };

export type Business = "Transport" | "Trading";
export const canOpen = ({ role }: User, business: Business) => ROLES[role].access.includes(business);
/** Only the owner sees and changes users and roles. */
export const isOwner = (user?: User) => user?.role === "SUPER_ADMIN";
/** What a person may be sent: everyone for the owner, only themselves for staff. */
export const visibleTo = ({ me, users }: Account): Account => ({ me, users: isOwner(me) ? users : [me] });

type Form = Record<string, string>;
export const MIN_PASSWORD = 8;

/** The details people may change about themselves. */
export function readProfile(form: Form, others: User[]) {
  const errors: Errors = {};
  const profile = { name: text(form, "name"), email: text(form, "email").toLowerCase(), phone: text(form, "phone") && readPhone(form, errors) };
  if (!profile.name) errors.name = "Enter the name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) errors.email = "Enter a valid email address.";
  else if (others.some(({ email }) => email === profile.email)) errors.email = "Another user already has this email.";
  return { profile, errors };
}

/** `current` is the user being edited. Left out when adding. */
export function readUser(form: Form, current: User | undefined, { me, users }: Account) {
  const others = users.filter(({ id }) => id !== current?.id);
  const { profile, errors } = readProfile(form, others);
  const user = { ...profile, username: text(form, "username").toLowerCase(), role: form.role as Role, active: form.active !== "no" };
  if (!/^[a-z0-9._-]{3,30}$/.test(user.username)) errors.username = "Use 3 to 30 letters, numbers, dots or dashes, without spaces.";
  else if (others.some(({ username }) => username === user.username)) errors.username = "Another user already has this username.";
  if (!Object.hasOwn(ROLES, user.role ?? "")) errors.role = "Choose a role.";
  else if (current?.id === me.id && user.role !== me.role) errors.role = "You cannot change your own role.";
  if (current?.id === me.id && !user.active) errors.active = "You cannot make yourself inactive.";
  if (!current || form.password) Object.assign(errors, checkPassword(form));
  return { user, errors };
}

/** Checks a new password typed twice. */
export function checkPassword({ password = "", again = "" }: Form): Errors {
  if (password.length < MIN_PASSWORD) return { password: `Use at least ${MIN_PASSWORD} characters.` };
  return password === again ? {} : { again: "This does not match the password above." };
}
