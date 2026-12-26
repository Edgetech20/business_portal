import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((done, fail) => {
    const cost: ScryptOptions = { N: 2 ** 14, r: 8, p: 5 }; // one of the strengths OWASP recommends for scrypt
    scrypt(password.normalize(), salt, 64, cost, (error, key) => (error ? fail(error) : done(key)));
  });

/** Salt and scrypt hash. The password cannot be read back from it. */
export async function hash(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

const NO_ONE = await hash(randomBytes(32).toString("hex"));
/** Takes as long when there is no such user or password, so the time does not tell which usernames exist. */
export async function matches(password: string, saved?: string) {
  const [salt, key] = (saved || NO_ONE).split(":").map((part) => Buffer.from(part, "hex"));
  return timingSafeEqual(await derive(password, salt), key) && Boolean(saved);
}
