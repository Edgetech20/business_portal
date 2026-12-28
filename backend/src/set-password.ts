// Gives a user a new random password: `npm run set-password` for the first owner, or `npm run set-password -- <username>`.
// It is run on the computer that holds the database, so nobody on the network can claim the owner's account.
import { randomBytes } from "node:crypto";
import { hash } from "./account/passwords.ts";
import { connect } from "./db.ts";
import { note } from "./logs.ts";

const prisma = connect();
const username = process.argv[2];
const user = await prisma.user.findFirst({ where: username ? { username } : { role: "SUPER_ADMIN", active: true }, orderBy: { id: "asc" } });
if (user) {
  const password = randomBytes(9).toString("base64url");
  await prisma.$transaction([prisma.user.update({ where: { id: user.id }, data: { password: await hash(password) } }), prisma.session.deleteMany({ where: { userId: user.id } })]);
  await note(prisma, { kind: "login", area: "Account", title: "Password reset on the server", record: user.username });
  console.log(`Username: ${user.username}\nPassword: ${password}\nChange it on My Profile after logging in.`);
} else {
  console.error("There is no such user.");
  process.exitCode = 1;
}
await prisma.$disconnect();
