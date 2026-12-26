import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPassword, readUser, visibleTo, type User } from "./user.ts";

const me: User = { id: 1, name: "Owner", username: "admin", email: "a@b.in", phone: "", role: "SUPER_ADMIN", active: true };
const staff: User = { ...me, id: 2, username: "ravi", email: "r@b.in", role: "TRANSPORT_STAFF" };
const ACCOUNT = { me, users: [me, staff] };
const form = { name: " New  Person ", username: "New.Person", email: "New@B.in", phone: "", role: "TRADING_STAFF", password: "long enough", again: "long enough" };
const bad = (changes: Record<string, string>, current?: User) => Object.keys(readUser({ ...form, ...changes }, current, ACCOUNT).errors);

test("a user is tidied, and needs a role, a free username and email, and a password", () => {
  const { user, errors } = readUser(form, undefined, ACCOUNT);
  assert.deepEqual([errors, user.name, user.username, user.email], [{}, "New Person", "new.person", "new@b.in"]);
  assert.deepEqual([bad({ username: "Ravi" }), bad({ email: "r@b.in" }), bad({ email: "x" }), bad({ role: "toString" }), bad({ phone: "123" }), bad({ username: "a@b.in" })], [["username"], ["email"], ["email"], ["role"], ["phone"], ["username"]]);
  assert.deepEqual([bad({ password: "" }), bad({ again: "other" }), bad({ password: "" , again: "" }, staff)], [["password"], ["again"], []]);
  assert.deepEqual(Object.keys(checkPassword({ password: "1234567", again: "1234567" })), ["password"]);
});

test("only the owner is sent the other users", () => {
  assert.deepEqual([visibleTo(ACCOUNT).users, visibleTo({ ...ACCOUNT, me: staff }).users], [[me, staff], [staff]]);
});

test("you cannot take away your own access", () => {
  assert.deepEqual(bad({ role: "TRADING_STAFF", active: "no", password: "" }, me), ["role", "active"]);
  assert.deepEqual(bad({ role: "SUPER_ADMIN", password: "" }, me), []);
});
