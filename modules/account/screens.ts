import { isOwner, type User } from "./user";

/** Pages in the account menu. Each business shows them inside its own frame. */
export const ACCOUNT_SCREENS = [
  { slug: "profile", name: "My Profile", detail: "Your details and password.", icon: "user" as const },
  { slug: "users", name: "Users & Roles", detail: "Who can use the portal, and what they can open.", icon: "people" as const, ownerOnly: true },
];
export const accountScreens = (me?: User) => ACCOUNT_SCREENS.filter(({ ownerOnly }) => !ownerOnly || isOwner(me));
