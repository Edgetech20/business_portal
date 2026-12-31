// Needs MySQL running. Uses its own database, the one in DATABASE_URL with _test added, and empties it first.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import type { Lists } from "../../modules/transport/lists.ts";
import type { Lists as TradeLists } from "../../modules/trading/lists.ts";
import { TITLES, type Logs } from "../../modules/logs/log.ts";
import { ORIGINAL, type Site } from "../../modules/website/content.ts";
import { billMoney } from "../../modules/trading/payments/payment.ts";
import type { SentMessage } from "../../modules/whatsapp/template.ts";
import { account, today, tripMoney } from "../../modules/transport/ledger/ledger.ts";

const root = resolve(import.meta.dirname, "../..");
if (!process.env.DATABASE_URL && existsSync(resolve(root, "backend/.env"))) process.loadEnvFile(resolve(root, "backend/.env"));
const url = new URL(process.env.DATABASE_URL ?? "mysql://root:@127.0.0.1:3306/joy_guru");
if (!url.pathname.endsWith("_test")) url.pathname += "_test";
process.env.DATABASE_URL = url.href;
process.env.FILES_DIR = mkdtempSync(join(tmpdir(), "joy-guru-files-"));

const { connect } = await import("./db.ts");
const { createApp } = await import("./app.ts");
const { seed } = await import("./seed.ts");
const { account: accountRoutes } = await import("./account/users.ts");
const { hash, matches } = await import("./account/passwords.ts");
const prisma = connect();
const server = createApp(prisma);
let base = "";

before(async () => {
  const update = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "backend/prisma.config.ts"], { cwd: root, encoding: "utf8" });
  assert.equal(update.status, 0, update.stdout + update.stderr);
  await prisma.payment.updateMany({ data: { reversesId: null } });
  for (const table of [prisma.payment, prisma.trip, prisma.transporter, prisma.party, prisma.rate, prisma.expense] as { deleteMany: () => Promise<unknown> }[]) await table.deleteMany();
  await prisma.tradePayment.updateMany({ data: { reversesId: null } });
  for (const table of [prisma.tradePayment, prisma.tradeBill, prisma.tradeContact, prisma.tradeProduct, prisma.tradeBusiness] as { deleteMany: () => Promise<unknown> }[]) await table.deleteMany();
  await prisma.whatsappTemplate.updateMany({ data: { active: false } });
  await prisma.whatsappTemplate.deleteMany({ where: { name: { in: ["Booked", "Due", "Test receipt"] } } });
  await prisma.orderRequest.deleteMany();
  await prisma.lorryOffer.deleteMany();
  await prisma.user.deleteMany();
  await prisma.log.deleteMany();
  await prisma.user.create({ data: { name: "Admin", username: "admin", phone: "", role: "SUPER_ADMIN", password: await hash("owner pass"), active: true } });
  assert.equal(await seed(prisma), true);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/transport`;
  cookie = (await logIn("Admin", "owner pass")).cookie;
});
after(async () => {
  server.close();
  await prisma.$disconnect();
  rmSync(process.env.FILES_DIR!, { recursive: true, force: true });
});

let cookie = "";
/** As the browser that is logged in. */
const ask = (address: string | URL, init: RequestInit = {}) => fetch(address, { ...init, headers: { cookie, ...init.headers } });
async function logIn(identifier: string, password: string) {
  const response = await fetch(new URL("/api/session", base), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identifier, password }) });
  const set = response.headers.get("set-cookie") ?? "";
  return { status: response.status, set, cookie: set.split(";")[0], ...((await response.json()) as { home?: string; message?: string }) };
}
const lists = async (): Promise<Lists> => (await ask(base)).json();
async function send(method: string, path: string, body?: unknown) {
  const response = await ask(path.startsWith("/api") ? new URL(path, base) : base + path, { method, ...(method !== "GET" && { headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }) });
  const reply = await response.json();
  return { status: response.status, id: reply.id as number, bad: Object.keys(reply.errors ?? {}), message: reply.message as string | undefined };
}
const order = { date: "2026-12-24", from: "Burdwan", to: "Kolkata", partyId: "1" };
const money = async (id: number) => {
  const { trips, payments } = await lists();
  return tripMoney(trips.find((trip) => trip.id === id)!, payments);
};

test("the sample records come back as the screens expect them", async () => {
  const { SAMPLE_PARTIES, SAMPLE_PAYMENTS, SAMPLE_TRIPS, SAMPLE_RATES, SAMPLE_EXPENSES } = await import("../../modules/transport/sample.ts");
  const found = await lists();
  assert.deepEqual([found.parties, found.payments, found.rates, found.expenses], [SAMPLE_PARTIES, SAMPLE_PAYMENTS, SAMPLE_RATES, SAMPLE_EXPENSES]);
  assert.deepEqual(found.trips, SAMPLE_TRIPS.toSorted((a, b) => a.id - b.id));
  assert.equal(await seed(prisma), false); // never twice
});

test("a shared lorry is booked, paid, reversed, delivered and kept", async () => {
  const { transporters } = await lists();
  const { id: owner, vehicles } = transporters[3];
  const bad = await send("POST", "/trips", { ...order, partyId: "", vehicle: vehicles[0].number, brokerage: "" });
  assert.deepEqual([bad.status, bad.bad], [422, ["partyId", "brokerage"]]);
  assert.deepEqual((await send("POST", "/trips", { ...order, vehicle: "X" })).bad, ["vehicle"]);
  assert.deepEqual((await send("POST", "/trips", { ...order, partyId: "999" })).bad, ["partyId"]);

  const full = { ...order, partyId2: "2", material2: "Rice", from2: "Durgapur", to2: "Howrah", vehicle: vehicles[0].number, driver: "Ravi", driverPhone: "9000022222", brokerage: "1500" };
  assert.deepEqual((await send("POST", "/trips", { ...full, driverPhone: "1" })).bad, ["driverPhone"]);
  const { id, status } = await send("POST", "/trips", full);
  assert.equal(status, 200);
  const saved = await money(id);
  assert.deepEqual([saved.transporterId, saved.driver], [owner, "Ravi"]);
  assert.deepEqual([saved.date, saved.brokerage, saved.loads.map(({ partyId }) => partyId), saved.status], ["2026-12-24", 1500, [1, 2], "Pending"]);

  const pay = { transporterId: String(owner), trip: String(id), amount: "1,000", date: today(), mode: "UPI" };
  assert.deepEqual((await send("POST", "/payments", { ...pay, amount: "1501" })).bad, ["amount"]);
  assert.deepEqual((await send("POST", "/payments", { ...pay, transporterId: "0" })).bad, ["transporterId"]);
  assert.equal((await send("POST", "/payments", { ...pay, transporterId: "1" })).status, 409); // not this transporter's trip
  const paid = await send("POST", "/payments", pay);
  assert.equal((await money(id)).pending, 500);

  // The parties can change after a payment. The transporter cannot, and the brokerage cannot go below what is received.
  assert.equal((await send("PUT", `/trips/${id}`, { ...full, partyId: "2", partyId2: "1" })).status, 200);
  assert.deepEqual((await money(id)).loads.map(({ partyId }) => partyId), [2, 1]);
  // One party can have two loads, each with its own route
  assert.equal((await send("PUT", `/trips/${id}`, { ...full, partyId2: "1" })).status, 200);
  assert.deepEqual((await money(id)).loads.map(({ partyId, from, to }) => [partyId, from, to]), [[1, "Burdwan", "Kolkata"], [1, "Durgapur", "Howrah"]]);
  assert.deepEqual((await send("PUT", `/trips/${id}`, { ...full, partyId2: "999" })).bad, ["partyId2"]);
  assert.deepEqual((await send("PUT", `/trips/${id}`, { ...full, vehicle: transporters[0].vehicles[0].number })).bad, ["vehicle"]);
  assert.deepEqual((await send("PUT", `/trips/${id}`, { ...full, brokerage: "999" })).bad, ["brokerage"]);

  assert.equal((await send("DELETE", `/trips/${id}`)).status, 409);
  assert.equal((await send("POST", `/payments/${paid.id}/reverse`)).status, 200);
  assert.equal((await send("POST", `/payments/${paid.id}/reverse`)).status, 409);
  assert.equal((await money(id)).received, 0);

  assert.deepEqual((await send("POST", `/trips/${id}/step`, { date: "2026-12-01" })).bad, ["date"]);
  for (const expected of ["In transit", "Completed"]) {
    assert.equal((await send("POST", `/trips/${id}/step`, { date: "2026-12-24" })).status, 200);
    assert.equal((await money(id)).status, expected);
  }
  assert.equal((await send("POST", `/trips/${id}/undo`)).status, 200);
  assert.deepEqual([(await money(id)).status, (await money(id)).delivered], ["In transit", ""]);
  await send("PUT", `/trips/${id}/dispute`, { reason: "Short weight" });
  assert.equal((await money(id)).dispute, "Short weight");
  await send("DELETE", `/trips/${id}/dispute`);
  assert.equal((await money(id)).dispute, undefined);
});

test("two people cannot both take the last of what is left", async () => {
  const { id: owner, vehicles } = (await lists()).transporters[3];
  const { id } = await send("POST", "/trips", { ...order, vehicle: vehicles[0].number, brokerage: "1500" });
  const pay = { transporterId: String(owner), trip: String(id), amount: "1500", date: today(), mode: "Cash" };
  const replies = await Promise.all([1, 2, 3].map(() => send("POST", "/payments", pay)));
  assert.deepEqual(replies.map(({ status }) => status).sort(), [200, 409, 409]);
  assert.equal((await money(id)).pending, 0);
});

test("parties and transporters are added, changed and kept while in use", async () => {
  const form = { name: "New Co", phone: "9000011111", city: "Burdwan" };
  assert.deepEqual((await send("POST", "/parties", { ...form, name: "sample party a" })).bad, ["name"]);
  const { id } = await send("POST", "/parties", form);
  await send("PUT", `/parties/${id}`, { ...form, city: "Howrah" });
  await send("PUT", "/parties/active", { ids: [id], active: false });
  const saved = await lists();
  const party = saved.parties.find((one) => one.id === id)!;
  assert.deepEqual([party.city, party.active], ["Howrah", false]);
  assert.equal((await send("DELETE", "/parties/1")).status, 409); // on a booking
  assert.equal((await send("DELETE", `/parties/${id}`)).status, 200);

  const owing = await send("POST", "/transporters", { ...form, opening: "500" });
  await send("PUT", `/transporters/${owing.id}`, { ...form, opening: "9" });
  const after = await lists();
  assert.equal(account(after.transporters.find((one) => one.id === owing.id)!, after.trips, after.payments).due, 500); // set once
  assert.equal((await send("DELETE", `/transporters/${owing.id}`)).status, 409); // has a balance

  const owner = await send("POST", "/transporters", { ...form, name: "Fleet Co" });
  const lorry = { number: "wb 41 z 9999", type: "Trailer", tyres: "12", tonnes: "21.5" };
  const vehicle = await send("POST", `/transporters/${owner.id}/vehicles`, lorry);
  assert.deepEqual((await send("POST", "/transporters/1/vehicles", lorry)).bad, ["number"]);
  assert.equal((await send("PUT", `/transporters/1/vehicles/${vehicle.id}`, lorry)).status, 404); // belongs to someone else
  await send("PUT", `/transporters/${owner.id}/vehicles/${vehicle.id}`, { ...lorry, tyres: "14", driver: "Ravi", driverPhone: "9000022222" });
  const fleet = (await lists()).transporters.find((one) => one.id === owner.id)!;
  assert.deepEqual([fleet.vehicles[0].number, fleet.vehicles[0].tyres, fleet.vehicles[0].tonnes, fleet.vehicles[0].driver], ["WB41Z9999", 14, 21.5, "Ravi"]);
  const { vehicles } = (await lists()).transporters[0];
  assert.equal((await send("DELETE", `/transporters/1/vehicles/${vehicles[0].id}`)).status, 409); // on a booking
  assert.equal((await send("DELETE", `/transporters/${owner.id}`)).status, 200);
});

test("rates and expenses are added, changed and deleted", async () => {
  assert.deepEqual((await send("POST", "/rates", { tyres: "12", tonnes: "25", amount: "1" })).bad, ["tonnes"]);
  const rate = await send("POST", "/rates", { tyres: "12", tonnes: "18", amount: "1,100" });
  await send("PUT", `/rates/${rate.id}`, { tyres: "12", tonnes: "18", amount: "1,250" });
  assert.equal((await lists()).rates.find(({ id }) => id === rate.id)?.amount, 1250);
  assert.equal((await send("DELETE", `/rates/${rate.id}`)).status, 200);
  assert.equal((await send("DELETE", `/rates/${rate.id}`)).status, 404);

  const form = { category: "Repairs", amount: "750", date: "2026-12-24", mode: "Cash" };
  const { id } = await send("POST", "/expenses", form);
  await send("PUT", `/expenses/${id}`, { ...form, amount: "800", note: "Fan ₹" });
  const saved = (await lists()).expenses.find((one) => one.id === id)!;
  assert.deepEqual([saved.amount, saved.note, saved.date], [800, "Fan ₹", "2026-12-24"]);
  assert.equal((await send("DELETE", `/expenses/${id}`)).status, 200);
  assert.equal((await send("POST", "/expenses", { ...form, amount: "99999999999" })).status, 400); // too large for the column
  assert.equal((await send("POST", "/expenses", { ...form, date: "2026-02-31" })).status, 400);
});

test("a document is stored, opened and deleted with its file", async () => {
  const data = Buffer.from("%PDF-1.4 test").toString("base64");
  assert.deepEqual((await send("POST", "/trips/2207/documents", { type: "Invoice", fileName: "a.html", fileType: "text/html", data })).bad, ["file"]);
  const { id } = await send("POST", "/trips/2207/documents", { type: "Invoice", fileName: "bill ₹.pdf", fileType: "application/pdf", data });
  const opened = await ask(`${base}/documents/${id}/file`);
  assert.deepEqual([opened.headers.get("content-type"), await opened.text()], ["application/pdf", "%PDF-1.4 test"]);
  assert.equal((await lists()).documents.find((one) => one.id === id)?.file, "bill ₹.pdf");
  assert.equal((await send("DELETE", `/documents/${id}`)).status, 200);
  assert.equal((await ask(`${base}/documents/${id}/file`)).status, 404);
  assert.equal(existsSync(join(process.env.FILES_DIR!, String(id))), false);
});

test("users are added and changed, and passwords stay in the backend", async () => {
  const API = "/api/account";
  const read = async () => (await ask(new URL(API, base))).json();
  const form = { name: "Ravi", username: "ravi", email: "ravi@example.com", role: "TRANSPORT_STAFF", password: "first pass", again: "first pass" };
  const { id } = await send("POST", `${API}/users`, form);
  assert.deepEqual((await send("POST", `${API}/users`, form)).bad, ["email", "username"]);
  const saved = await prisma.user.findUniqueOrThrow({ where: { id } });
  assert.deepEqual([saved.password.includes("first"), await matches("first pass", saved.password), await matches("First pass", saved.password)], [false, true, false]);
  assert.equal((await send("PUT", `${API}/users/${id}`, { ...form, role: "TRADING_STAFF", password: "", again: "" })).status, 200);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id } })).password, saved.password); // kept when left empty
  const { me, users } = await read();
  assert.deepEqual([me.username, users.length, users[1].role, JSON.stringify(users).includes("password")], ["admin", 2, "TRADING_STAFF", false]);

  assert.equal((await send("DELETE", `${API}/users/${me.id}`)).status, 409);
  assert.deepEqual((await send("PUT", `${API}/users/${me.id}`, { ...form, username: "admin", email: "a@example.com", role: "SUPER_ADMIN" })).bad, ["password"]);
  assert.deepEqual((await send("PUT", `${API}/profile`, { name: "Owner", email: "ravi@example.com" })).bad, ["email"]);
  assert.equal((await send("PUT", `${API}/profile`, { name: "Owner", email: "owner@example.com" })).status, 200);
  assert.equal((await read()).me.name, "Owner");
  assert.equal(await matches("", ""), false);
  assert.equal((await send("PUT", `${API}/profile/password`, { current: "owner pass", password: "my password", again: "my password" })).status, 200);
  assert.deepEqual((await send("PUT", `${API}/profile/password`, { current: "wrong", password: "another one", again: "another one" })).bad, ["current"]);
  assert.equal((await send("PUT", `${API}/profile/password`, { current: "my password", password: "another one", again: "another one" })).status, 200);
  assert.equal((await send("DELETE", `${API}/users/${id}`)).status, 200);
});

test("staff cannot manage users", async () => {
  const me = { id: 9, name: "S", username: "staff", email: "", phone: "", role: "TRANSPORT_STAFF" as const, active: true };
  const call = { ids: [1], body: {}, form: {}, db: prisma, lists: { me, users: [me] }, session: "" };
  const routes = Object.keys(accountRoutes).filter((route) => route.includes("/users"));
  assert.equal(routes.length, 3);
  for (const route of routes) await assert.rejects(accountRoutes[route](call), { status: 403 });
});

test("cement is bought and sold on credit, numbered, paid, cancelled and kept", async () => {
  const T = "/api/trading";
  const read = async (): Promise<TradeLists> => (await ask(new URL(T, base))).json();
  const state = async (id: number) => {
    const { bills, contacts, payments } = await read();
    const { number, total, pending, state } = billMoney(bills, contacts, payments, today()).find((one) => one.id === id)!;
    return [number, total, pending, state];
  };
  const who = { name: "Maa Tara Stores", phone: "9876543210", city: "Burdwan" };
  assert.deepEqual((await send("POST", `${T}/contacts`, { ...who, kind: "customer" })).bad, ["type"]);
  const customer = await send("POST", `${T}/contacts`, { ...who, kind: "customer", type: "Retailer", opening: "500" });
  const supplier = await send("POST", `${T}/contacts`, { ...who, kind: "supplier" }); // the same firm on the other side
  assert.deepEqual((await send("POST", `${T}/contacts`, { ...who, kind: "supplier" })).bad, ["name"]);
  const product = await send("POST", `${T}/products`, { name: "PPC", hsn: "2523", gst: "18" });

  const sale = { contactId: String(customer.id), date: today(), gst: "no", productId: String(product.id), bags: "10", rate: "342.50" };
  assert.deepEqual((await send("POST", `${T}/sales`, { ...sale, contactId: String(supplier.id), bags: "" })).bad, ["contactId", "bags"]);
  assert.deepEqual((await send("POST", `${T}/sales`, { ...sale, gst: "yes" })).bad, ["gst"]); // no GSTIN of our own yet
  assert.equal((await send("PUT", `${T}/business`, { name: "Joy Guru Trader", gstin: "19AAAAA0000A1Z5" })).status, 200);
  assert.deepEqual((await send("POST", `${T}/sales`, { ...sale, paid: "9999", mode: "Cash" })).bad, ["paid"]);

  const [first, second, taxed] = [await send("POST", `${T}/sales`, sale), await send("POST", `${T}/sales`, sale), await send("POST", `${T}/sales`, { ...sale, gst: "yes" })];
  const [one, two, three] = [await state(first.id), await state(second.id), await state(taxed.id)];
  assert.match([one[0], two[0], three[0]].join(), /^INV\/\d\d-\d\d\/001,INV\/\d\d-\d\d\/002,GST\/\d\d-\d\d\/001$/);
  assert.deepEqual([one.slice(1), three.slice(1)], [[3425, 3425, "Pending"], [4042, 4042, "Pending"]]);

  // 500 for the opening balance, the first bill, then part of the second
  const paid = await send("POST", `${T}/payments`, { contactId: String(customer.id), amount: "4,000", date: today(), mode: "UPI" });
  assert.deepEqual([(await state(first.id)).slice(2), (await state(second.id)).slice(2)], [[0, "Paid"], [3350, "Part paid"]]);
  // A cancelled bill keeps its number, and its money moves to the next one
  assert.equal((await send("POST", `${T}/bills/${first.id}/cancel`)).status, 200);
  assert.deepEqual([(await state(first.id)).slice(2), (await state(second.id)).slice(2)], [[0, "Cancelled"], [0, "Paid"]]);
  assert.deepEqual([(await send("POST", `${T}/bills/${first.id}/cancel`)).status, (await send("PUT", `${T}/bills/${first.id}`, sale)).status], [409, 409]);
  assert.deepEqual([(await send("POST", `${T}/payments/${paid.id}/reverse`)).status, (await send("POST", `${T}/payments/${paid.id}/reverse`)).status], [200, 409]);

  // The rate can change on a bill, but not its number. The product's new name does not reach old bills
  await send("PUT", `${T}/products/${product.id}`, { name: "PPC Gold", hsn: "2523", gst: "28" });
  assert.equal((await send("PUT", `${T}/bills/${taxed.id}`, { ...sale, gst: "yes", rate: "300" })).status, 200);
  assert.deepEqual([(await state(taxed.id)).slice(0, 2), (await read()).bills.find(({ id }) => id === taxed.id)!.items[0].name], [[three[0], 3540], "PPC"]);

  const bought = { ...sale, contactId: String(supplier.id), number: "ab-12", paid: "1000", mode: "Cash" };
  const purchase = await send("POST", `${T}/purchases`, bought);
  assert.deepEqual(await state(purchase.id), ["AB-12", 3425, 2425, "Part paid"]);
  assert.deepEqual((await send("POST", `${T}/purchases`, bought)).bad, ["number"]);
  // The second sale takes its bags from the purchase, which then has none left and cannot be cancelled
  const from = { ...sale, purchaseId: String(purchase.id) };
  assert.equal((await send("PUT", `${T}/bills/${second.id}`, from)).status, 200);
  assert.equal((await read()).bills.find(({ id }) => id === second.id)!.items[0].purchaseId, purchase.id);
  assert.deepEqual([(await send("POST", `${T}/sales`, { ...from, bags: "1" })).bad, (await send("PUT", `${T}/bills/${purchase.id}`, { ...bought, bags: "9" })).bad], [["bags"], ["bags"]]);
  assert.equal((await send("POST", `${T}/bills/${purchase.id}/cancel`)).status, 409);
  // Someone new is saved with the sale, or not at all
  const walkIn = { ...sale, contactId: "", name: "New Stores", type: "Retailer", phone: "9876543211", city: "Katwa", paid: "100", mode: "Cash" };
  const named = async () => (await read()).contacts.filter(({ name }) => name === "New Stores");
  assert.deepEqual([(await send("POST", `${T}/sales`, { ...walkIn, bags: "" })).bad, await named()], [["bags"], []]);
  const sold = await send("POST", `${T}/sales`, walkIn);
  const { bills: after, payments: money } = await read();
  const [added] = await named();
  assert.deepEqual([after.find(({ id }) => id === sold.id)!.contactId, money.at(-1)!.contactId], [added.id, added.id]);
  assert.deepEqual((await send("POST", `${T}/sales`, walkIn)).bad, ["name"]);
  assert.deepEqual([(await send("DELETE", `${T}/contacts/${supplier.id}`)).status, (await send("DELETE", `${T}/products/${product.id}`)).status, (await send("DELETE", `${T}/bills/${taxed.id}`)).status], [409, 409, 200]);

  // Deleting: the balance follows, and a purchase goes only after its sales
  const remove = async (path: string) => (await send("DELETE", `${T}/${path}`)).status;
  const paidNow = money.at(-1)!.id;
  assert.deepEqual([(await state(sold.id))[2], await remove(`payments/${paidNow}`), (await state(sold.id))[2]], [3325, 200, 3425]);
  const [again, twice] = [await send("POST", `${T}/payments`, { contactId: String(added.id), amount: "500", date: today(), mode: "UPI" }), await send("POST", `${T}/payments`, { contactId: String(added.id), amount: "700", date: today(), mode: "UPI" })];
  const undo = await send("POST", `${T}/payments/${again.id}/reverse`);
  await send("POST", `${T}/payments/${twice.id}/reverse`);
  assert.deepEqual([(await state(sold.id))[2], await remove(`payments/${undo.id}`), (await state(sold.id))[2]], [3425, 200, 2925]); // the 500 counts again
  assert.equal(await remove(`payments/${twice.id}`), 200); // with its reversal
  assert.deepEqual((await read()).payments.filter(({ contactId }) => contactId === added.id).map(({ id }) => id), [again.id]);
  assert.deepEqual([await remove(`contacts/${added.id}`), await remove(`bills/${sold.id}`), await remove(`payments/${again.id}`), await remove(`contacts/${added.id}`)], [409, 200, 200, 200]);
  assert.deepEqual([await remove(`bills/${purchase.id}`), await remove(`bills/${second.id}`), await remove(`bills/${purchase.id}`), await remove(`bills/${purchase.id}`)], [409, 200, 200, 404]);

  assert.deepEqual([(await read()).business.gstOn, (await read()).business.showGstin], [true, false]);
  await send("PUT", `${T}/business`, { name: "Joy Guru Trader", gstin: "19AAAAA0000A1Z5", gstOn: "no", showGstin: "yes", terms: `<ol><li onclick="x()"><strong>Pay</strong> ${"soon ".repeat(200)}</li></ol><script>` });
  assert.match((await read()).business.terms, /^<ol><li><b>Pay<\/b> (soon ){200}<\/li><\/ol>$/);
  assert.deepEqual([(await read()).business.gstOn, (await read()).business.showGstin], [false, true]);
  assert.deepEqual((await send("POST", `${T}/sales`, { ...sale, gst: "yes" })).bad, ["gst"]);
});

test("nothing opens without a login, and staff stay in their own business", async () => {
  const get = async (path: string, as: string) => (await fetch(new URL(path, base), { headers: { cookie: as } })).status;
  const put = (path: string, as: string, body: object) => fetch(new URL(path, base), { method: "PUT", headers: { cookie: as, "content-type": "application/json" }, body: JSON.stringify(body) });
  for (const path of ["/api/transport", "/api/trading", "/api/trading/whatsapp", "/api/account", "/api/transport/documents/1/file", "/api/nothing"]) assert.deepEqual([await get(path, ""), await get(path, `joy_guru_session=${"0".repeat(64)}`)], [401, 401], path);
  assert.equal((await fetch(`${base}/parties`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, 401);

  const staff = { name: "Asha", username: "asha", email: "asha@example.com", role: "TRADING_STAFF", password: "asha pass", again: "asha pass" };
  const { id } = await send("POST", "/api/account/users", staff);
  const first = await logIn("ASHA@example.com", "asha pass");
  assert.deepEqual([first.home, await get("/api/account", first.cookie), await get("/api/transport", first.cookie), await get("/api/trading", first.cookie), await get("/api/trading/whatsapp", first.cookie)], ["/trading/purchases", 200, 403, 200, 200]);
  assert.equal((await fetch(new URL("/api/trading/whatsapp/connect", base), { method: "POST", headers: { cookie: first.cookie, "content-type": "application/json" }, body: "{}" })).status, 403);
  assert.match(first.set, /HttpOnly; SameSite=Lax; Max-Age=43200$/);
  const token = first.cookie.split("=")[1];
  assert.equal(await prisma.session.count({ where: { id: token } }), 0); // only its hash is saved

  // A new role counts at once. A new password, being inactive, logging out and time each end the login.
  await send("PUT", `/api/account/users/${id}`, { ...staff, role: "TRANSPORT_STAFF", password: "", again: "" });
  assert.equal(await get("/api/transport", first.cookie), 200);
  assert.deepEqual([await get("/api/trading", first.cookie), await get("/api/trading/whatsapp", first.cookie)], [403, 403]);
  const second = await logIn("asha", "asha pass");
  assert.equal((await put("/api/account/profile/password", second.cookie, { current: "asha pass", password: "asha new pass", again: "asha new pass" })).status, 200);
  assert.deepEqual([await get("/api/account", first.cookie), await get("/api/account", second.cookie)], [401, 200]);
  await fetch(new URL("/api/session", base), { method: "DELETE", headers: { cookie: second.cookie } });
  assert.equal(await get("/api/account", second.cookie), 401);
  const third = await logIn("asha", "asha new pass");
  await prisma.session.updateMany({ where: { userId: id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal(await get("/api/account", third.cookie), 401);
  const fourth = await logIn("asha", "asha new pass");
  await send("PUT", `/api/account/users/${id}`, { ...staff, active: "no", password: "", again: "" });
  assert.deepEqual([await get("/api/account", fourth.cookie), (await logIn("asha", "asha new pass")).status], [401, 401]);
});

test("guessing a password is stopped, without telling which usernames exist", async () => {
  await send("POST", "/api/account/users", { name: "Dev", username: "dev", email: "dev@example.com", role: "TRANSPORT_STAFF", password: "dev's pass", again: "dev's pass" });
  for (const name of ["dev", "nobody"]) {
    const tries = await Promise.all(Array.from({ length: 8 }, () => logIn(name, "wrong")));
    assert.deepEqual(tries.map(({ status }) => status).sort(), [401, 401, 401, 401, 401, 429, 429, 429], name);
  }
  assert.equal((await logIn("dev@example.com", "dev's pass")).status, 429); // locked by either name
  await prisma.user.create({ data: { name: "New", username: "new", phone: "", role: "SUPER_ADMIN", password: "", active: true } });
  assert.deepEqual([(await logIn("new", "")).status, (await logIn("", "")).status], [401, 401]);
});

test("a route follows the road between two towns", async () => {
  const route = async (from: string, to: string) => (await (await fetch(`${base.replace("/transport", "/route")}?${new URLSearchParams({ from, to })}`)).json()).route as { km: number; line: [number, number][] } | null;
  for (const [from, to, least, most] of [["Burdwan", "Kolkata", 90, 125], ["Durgapur", "Asansol", 35, 55], ["Kolkata", "Siliguri", 520, 650], ["Delhi", "Mumbai", 1300, 1550]] as const) {
    const there = await route(from, to);
    assert.ok(there && there.km > least && there.km < most && there.line.length > 8, `${from} to ${to}: ${there?.km} km, ${there?.line.length} points`);
    const back = await route(to, from);
    assert.ok(Math.abs(back!.km - there.km) <= 2); // two roads can take equally long
    assert.deepEqual(back!.line.at(-1), there.line[0]);
  }
  assert.deepEqual([await route("Nowhere at all", "Kolkata"), await route("Kolkata", "Kolkata"), await route("Port Blair", "Kolkata")], [null, null, null]);
});

test("WhatsApp messages go by their templates, once, and never to the wrong person", async () => {
  const messages = async (): Promise<SentMessage[]> => (await ask(`${base}/messages`)).json();
  /** Nothing is linked here, so each ends up as not sent. */
  const settled = async (count: number) => {
    for (let tries = 0; tries < 200; tries++) {
      const all = await messages();
      if (all.length === count && all.every(({ status }) => status === "Failed" || status === "Opened")) return all;
      await new Promise((done) => setTimeout(done, 25));
    }
    return assert.fail(JSON.stringify(await messages()));
  };
  const { transporters, parties } = await lists();
  const template = { name: "Booked", event: "booked", recipient: "party", message: "{name}: {vehicle}, {route}", active: "no" };
  assert.deepEqual((await send("POST", "/templates", { ...template, message: "Pay {brokerage}" })).bad, ["message"]);
  const { id } = await send("POST", "/templates", template);
  assert.deepEqual((await send("POST", "/templates", template)).bad, ["name"]);
  const now = { ...order, date: today(), partyId2: "2", from2: "Durgapur", to2: "Howrah" };
  const lorry = { vehicle: transporters[4].vehicles[0].number, driver: "Ravi", driverPhone: "9000022222", brokerage: "900" };
  await send("POST", "/trips", { ...now, ...lorry });
  assert.equal((await messages()).length, 0); // off

  await send("PUT", "/templates/active", { ids: [id], active: true });
  const trip = await send("POST", "/trips", now);
  assert.equal((await messages()).length, 0); // no lorry yet
  await send("PUT", `/trips/${trip.id}`, { ...now, ...lorry });
  const [second, first] = await settled(2);
  const plate = lorry.vehicle.match(/[A-Z]+|\d+/g)!.join(" ");
  assert.deepEqual([first.name, first.phone, first.text], [parties[0].name, parties[0].phone, `${parties[0].contact}: ${plate}, Burdwan to Kolkata`]);
  assert.equal(second.text, `${parties[1].contact}: ${plate}, Durgapur to Howrah`); // each party sees its own load only
  assert.match(first.problem, /not connected/);

  assert.equal((await send("POST", `/messages/${first.id}/retry`)).status, 200);
  await settled(2);
  const write = { templateId: String(id), phone: parties[0].phone, message: "Hello", own: "yes" };
  assert.equal((await send("POST", `/trips/${trip.id}/messages`, { ...write, phone: "9999999999" })).status, 409); // nobody on this booking
  assert.equal((await send("POST", `/trips/${trip.id}/messages`, write)).status, 200);
  const [opened] = await settled(3);
  assert.deepEqual([opened.status, opened.text], ["Opened", "Hello"]);
  assert.equal((await send("POST", `/messages/${opened.id}/retry`)).status, 409);

  // A reminder is written once for each booking
  const { createOutbox } = await import("./whatsapp/outbox.ts");
  const { reminders } = await import("../../modules/transport/whatsapp/message.ts");
  const { readLists } = await import("./transport/lists.ts");
  const sent: string[] = [];
  const outbox = createOutbox(prisma, { business: "transport", area: "Transport", deliver: async (_, phone, _name, text) => void sent.push(`${phone} ${text}`), readLists, outgoing: () => [], reminders });
  await send("PUT", "/templates/active", { ids: [id], active: false });
  for (let step = 0; step < 2; step++) await send("POST", `/trips/${trip.id}/step`, { date: today() });
  await send("POST", "/templates", { name: "Due", event: "pending", recipient: "transporter", days: "0", time: "00:00", message: "{booking} {pending}" });
  await outbox.tick();
  await outbox.tick();
  assert.deepEqual(sent.filter((one) => one.includes(`TB-${trip.id} `)), [`${transporters[4].phone} TB-${trip.id} ₹900`]);
  await prisma.whatsappTemplate.deleteMany({ where: { name: { in: ["Booked", "Due"] } } });
});

test("a load asked for on the website reaches the portal and becomes one booking", async () => {
  const asked = { from: "Burdwan", to: "Patna", material: "Rice", tonnes: "12", name: "Web Customer", phone: "98765 00001" };
  const post = (form: object, type = "application/json") => fetch(new URL("/api/request/load", base), { method: "POST", headers: { "content-type": type }, body: JSON.stringify(form) }); // no login
  assert.deepEqual([(await post({ ...asked, phone: "12" })).status, (await post(asked, "text/plain")).status, (await fetch(new URL("/api/request/load", base))).status], [422, 415, 401]);
  const { id } = (await (await post({ ...asked, closed: "yes", tripId: "1", tyres: "99" })).json()) as { id: number };
  const request = async () => (await lists()).requests.find((one) => one.id === id)!;
  const { at, ...saved } = await request();
  assert.ok(Date.now() - Date.parse(at) < 60_000);
  assert.deepEqual(saved, { id, name: "Web Customer", phone: "9876500001", from: "Burdwan", to: "Patna", material: "Rice", tonnes: 12, tyres: 10, closed: false, trip: 0 }); // the rest is not theirs to set

  await send("PUT", `/requests/${id}/closed`, { closed: "yes" });
  assert.equal((await request()).closed, true);
  assert.equal((await send("POST", "/trips", { ...order, from: "", requestId: String(id) })).status, 422);
  assert.equal((await request()).trip, 0);
  const trip = await send("POST", "/trips", { ...order, requestId: String(id) });
  assert.deepEqual([(await request()).trip, (await request()).closed], [trip.id, false]);
  assert.deepEqual([(await send("POST", "/trips", { ...order, requestId: String(id) })).status, (await send("PUT", `/requests/${id}/closed`, { closed: "yes" })).status], [409, 409]);
  await send("DELETE", `/trips/${trip.id}`);
  assert.equal((await request()).trip, 0);

  for (let i = 1; i < 5; i++) assert.equal((await post(asked)).status, 200);
  assert.deepEqual([(await post(asked)).status, (await post({ ...asked, phone: "9876500002" })).status], [429, 200]);
  assert.equal((await send("DELETE", `/requests/${id}`)).status, 200);
  assert.equal(await request(), undefined);
});

test("lorries offered on the website become one transporter", async () => {
  const offered = { name: "Web Owner", phone: "9876500003", lorries: "2", numbers: "WB 41 Z 1001, WB 41 Z 1002", town: "Asansol" };
  const post = async (form: object) => (await fetch(new URL("/api/request/lorry", base), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) })).json() as Promise<{ id: number; errors?: object }>;
  assert.deepEqual(Object.keys((await post({ ...offered, lorries: "1" })).errors!), ["numbers"]);
  const { id } = await post(offered);
  const offer = async () => (await lists()).offers.find((one) => one.id === id)!;
  const { at: _, ...saved } = await offer();
  assert.deepEqual(saved, { id, name: "Web Owner", phone: "9876500003", lorries: 2, numbers: "WB41Z1001,WB41Z1002", town: "Asansol", closed: false, transporterId: 0 });
  const details = { name: "Web Owner", phone: "9876500003", city: "Asansol", offerId: String(id) };
  const added = await send("POST", "/transporters", details);
  assert.equal((await offer()).transporterId, added.id);
  assert.deepEqual([(await send("POST", "/transporters", { ...details, name: "Again" })).status, (await send("PUT", `/offers/${id}/closed`, { closed: "yes" })).status], [409, 409]);
  await send("DELETE", `/transporters/${added.id}`);
  await send("PUT", `/offers/${id}/closed`, { closed: "yes" });
  assert.deepEqual([(await offer()).transporterId, (await offer()).closed], [0, true]);
  assert.equal((await send("DELETE", `/offers/${id}`)).status, 200);
});

test("requests that are not from the screens are refused", async () => {
  const post = (body: string, type: string) => ask(`${base}/expenses`, { method: "POST", headers: { "content-type": type }, body });
  assert.deepEqual([(await post("{}", "text/plain")).status, (await post("[", "application/json")).status, (await post("[]", "application/json")).status], [415, 400, 400]);
  assert.deepEqual([(await send("POST", "/nothing", {})).status, (await send("DELETE", "/parties/99999")).status], [404, 404]);
  assert.deepEqual([(await send("GET", "/api/constructor")).status, (await send("GET", "/api/account/documents/1/file")).status], [404, 404]);
  assert.equal((await send("POST", "/parties", { name: "x".repeat(501) })).status, 400);
});

test("logins, changes, messages and errors are logged, for the owner only", async () => {
  const logs = async (as = cookie) => fetch(new URL(`/api/logs?from=${today()}&to=${today()}`, base), { headers: { cookie: as } });
  const last = async (count = 1) => ((await (await logs()).json()) as Logs).logs.slice(0, count);
  const routes = { transport: { ...(await import("./transport/contacts.ts")).contacts, ...(await import("./transport/bookings.ts")).bookings, ...(await import("./transport/money.ts")).money, ...(await import("./transport/requests.ts")).requests }, trading: (await import("./trading/trading.ts")).trading, account: accountRoutes, website: (await import("./website/website.ts")).website };
  for (const [area, all] of Object.entries(routes)) assert.deepEqual(Object.keys(TITLES[area]).sort(), Object.keys(all).sort(), area);

  const { id } = await send("POST", "/parties", { name: "Log Party", phone: "9876543210", city: "Burdwan" });
  await send("PUT", `/parties/${id}`, { name: "Log Party", phone: "9876543211", city: "Burdwan" });
  let [log] = await last();
  assert.deepEqual([log.kind, log.area, log.who, log.title, log.record, log.details], ["change", "Transport", "Owner", "Party changed", "Log Party", [["Phone", "9876543210", "9876543211"]]]);
  await send("PUT", `/parties/${id}`, { name: "Log Party", phone: "9876543211", city: "Burdwan" });
  [log] = await last();
  assert.deepEqual([log.record, log.details], ["Log Party", [["Saved", "", "Nothing was different"]]]);
  assert.equal((await send("POST", "/parties", { name: "" })).status, 422);
  assert.equal((await last())[0].id, log.id); // nothing was saved, so nothing is logged

  const person = { name: "Logged", username: "logged", email: "logged@example.com", role: "TRADING_STAFF", password: "first secret", again: "first secret" };
  const user = await send("POST", "/api/account/users", person);
  await send("PUT", `/api/account/users/${user.id}`, { ...person, password: "other secret", again: "other secret" });
  [log] = await last();
  assert.deepEqual([log.title, log.record, log.details], ["User changed", "Logged", [["Password", "", "Changed"]]]);
  await logIn("logged", "wrong secret");
  await logIn("typed secret", "x");
  const staff = await logIn("logged", "other secret");
  assert.equal((await logs(staff.cookie)).status, 403);
  assert.deepEqual((await last(2)).map(({ title, who }) => [title, who]), [["Request refused", "Logged"], ["Logged in", "Logged"]]);
  assert.ok((await last(5)).some(({ title, who }) => title === "Login failed, wrong password" && who === "Logged"));

  const customer = await send("POST", "/api/trading/contacts", { name: "Log Customer", phone: "9876543210", city: "Burdwan", kind: "customer", type: "Retailer" });
  const words = { contactId: String(customer.id), phone: "9876543210", message: "Please pay" };
  assert.equal((await send("POST", "/api/trading/messages", { ...words, phone: "9999999999" })).status, 409);
  await send("POST", "/api/trading/messages", { ...words, own: "yes" });
  [log] = await last();
  assert.deepEqual([log.title, log.who, log.record, log.details.slice(1)], ["WhatsApp message written", "Owner", "Log Customer, Log Customer", [["Message", "", "Please pay"], ["Sent from", "", "Own WhatsApp"]]]);

  // Sent by itself when a payment comes in, and kept apart from Transport's
  const { id: template } = await send("POST", "/api/trading/templates", { name: "Test receipt", event: "received", recipient: "customer", message: "Got {amount}" });
  assert.equal((await send("PUT", `/templates/${template}`, { name: "x" })).status, 404);
  await send("POST", "/api/trading/payments", { contactId: String(customer.id), amount: "250", date: today(), mode: "Cash" });
  let mine: SentMessage[] = [];
  for (let tries = 0; tries < 200 && mine[0]?.status !== "Failed"; tries++) {
    mine = ((await (await ask(new URL("/api/trading/messages", base))).json()) as SentMessage[]).filter(({ contactId }) => contactId === customer.id);
    await new Promise((done) => setTimeout(done, 25));
  }
  assert.deepEqual(mine.map(({ text, status }) => [text, status]), [["Got ₹250", "Failed"], ["Please pay", "Opened"]]);
  assert.equal(((await (await ask(`${base}/messages`)).json()) as SentMessage[]).some(({ contactId }) => contactId), false);
  await send("DELETE", `/api/trading/templates/${template}`);
  for (let tries = 0; tries < 200 && !(await last(3)).some(({ title }) => title === "WhatsApp message not sent"); tries++) await new Promise((done) => setTimeout(done, 25));
  await fetch(new URL("/api/session", base), { method: "DELETE", headers: { cookie: staff.cookie } });
  assert.equal((await last())[0].title, "Logged out");
  const all = JSON.stringify(await last(2000));
  for (const secret of ["first secret", "other secret", "wrong secret", "typed secret", "scrypt"]) assert.ok(!all.includes(secret), secret);
  assert.deepEqual([(await logs("")).status, (await ask(new URL("/api/logs?from=x&to=y", base))).status, (await send("DELETE", "/api/logs")).status], [401, 400, 404]);
});

test("the owner changes the website, and anyone can read it", async () => {
  await prisma.websiteText.deleteMany();
  await prisma.websiteSection.deleteMany();
  await prisma.websiteContact.deleteMany();
  const W = "/api/website";
  const site = async (): Promise<Site> => (await fetch(new URL("/api/site", base))).json();
  assert.deepEqual((await site()).texts, ORIGINAL.texts);
  const questions = (await site()).questions.length;
  const contact = { ...ORIGINAL.texts, group: "contact", phone: "+91 98765 43210", footerAbout: "Since 1998" };
  assert.deepEqual((await send("PUT", `${W}/texts`, { ...contact, phone: "x" })).bad, ["phone"]);
  assert.equal((await send("PUT", `${W}/texts`, contact)).status, 200);
  assert.deepEqual([(await site()).texts.phone, (await site()).texts.footerAbout, (await site()).texts.homeTitle], ["9876543210", "Since 1998", ORIGINAL.texts.homeTitle]);

  const { id } = await send("POST", `${W}/questions`, { question: "Do you load on Sundays?", answer: "Yes." });
  assert.equal((await site()).questions.at(-1)!.id, id);
  await send("POST", `${W}/questions/${id}/move`, { to: "up" });
  assert.equal((await site()).questions.at(-2)!.id, id);
  await send("DELETE", `${W}/questions/${id}`);
  assert.equal((await site()).questions.length, questions);

  for (const value of ["98765 43210", "0342 256 1234"]) assert.equal((await send("POST", `${W}/contacts`, { kind: "phone", label: "Office", value })).status, 200);
  assert.deepEqual((await send("POST", `${W}/contacts`, { kind: "email", value: "x" })).bad, ["value"]);
  const second = (await site()).contacts[1];
  await send("POST", `${W}/contacts/${second.id}/move`, { to: "up" });
  await send("PUT", `${W}/contacts/${second.id}`, { kind: "email", label: "", value: "office@example.com" });
  assert.deepEqual((await site()).contacts.map(({ kind, value }) => [kind, value]), [["email", "office@example.com"], ["phone", "9876543210"]]);
  await send("DELETE", `${W}/contacts/${second.id}`);
  assert.equal((await site()).contacts.length, 1);

  const png = Buffer.from("89504e470d0a1a0a0000", "hex");
  assert.deepEqual((await send("POST", `${W}/pictures`, { data: Buffer.from("<svg onload=x>").toString("base64") })).bad, ["picture"]);
  const upload = async () => (await send("POST", `${W}/pictures`, { data: png.toString("base64") })).id;
  const [used, unused] = [await upload(), await upload()];
  await prisma.websitePicture.updateMany({ data: { at: new Date(Date.now() - 2 * 864e5) } });
  const design = { look: { back: "navy" }, blocks: [{ key: "a", type: "text", span: 6, fields: { html: "<p onclick=x>Since <b>1998</b></p>" } }, { key: "b", type: "picture", span: 6, fields: { picture: String(used) } }] };
  assert.deepEqual((await send("POST", `${W}/sections`, { title: "", design })).bad, ["title"]);
  const section = await send("POST", `${W}/sections`, { title: "About us", design });
  const [saved] = (await site()).sections;
  assert.deepEqual([saved.design.look.back, saved.design.blocks[0].fields.html, saved.design.blocks[1].fields.picture], ["navy", "<p>Since <b>1998</b></p>", String(used)]);
  const picture = (id: number) => fetch(new URL(`/api/site/picture/${id}`, base));
  const found = await picture(used);
  assert.deepEqual([found.status, found.headers.get("content-type"), Buffer.from(await found.arrayBuffer()).equals(png)], [200, "image/png", true]);
  assert.equal((await picture(unused)).status, 404); // no section uses it
  await send("PUT", `${W}/sections/${section.id}/active`, { active: "no" });
  assert.equal((await site()).sections.length, 0); // off the website, still in the editor
  assert.equal((await (await ask(new URL(W, base))).json()).sections[0].active, false);
  await send("PUT", `${W}/sections/${section.id}`, { title: "About us", design: { blocks: [] } });
  assert.equal((await picture(used)).status, 404);

  await send("POST", "/api/account/users", { name: "Web", username: "web", email: "web@example.com", role: "TRANSPORT_STAFF", password: "web's pass", again: "web's pass" });
  const staff = await logIn("web", "web's pass");
  for (const [method, path] of [["GET", W], ["PUT", `${W}/texts`], ["DELETE", `${W}/sections/${section.id}`]]) assert.equal((await fetch(new URL(path, base), { method, headers: { cookie: staff.cookie, "content-type": "application/json" }, ...(method !== "GET" && { body: "{}" }) })).status, 403, path);
  assert.equal((await fetch(new URL(W, base))).status, 401);
});

test("the WhatsApp login comes back from the database exactly as it was", async () => {
  const library = await import("baileys");
  const { readLogin } = await import("./whatsapp/whatsapp-login.ts");
  await prisma.whatsappLogin.deleteMany();
  const first = await readLogin(prisma, library, "transport");
  const key = library.initAuthCreds().signedIdentityKey;
  // More than one at once, names that differ only in capitals, and as many as WhatsApp makes at a new link
  const many = Object.fromEntries(Array.from({ length: 812 }, (_, i) => [String(i), key]));
  await Promise.all([first.saveCreds(), first.state.keys.set({ "pre-key": many }), first.state.keys.set({ session: { aB: Buffer.from([1, 255]), Ab: Buffer.from([2]) } }), first.state.keys.set({ "app-state-sync-key": { "x/+=": { keyData: Buffer.from([9]) } } })]);
  const again = await readLogin(prisma, library, "transport");
  assert.notDeepEqual((await readLogin(prisma, library, "trading")).state.creds.noiseKey, again.state.creds.noiseKey); // the other number has its own
  assert.deepEqual(again.state.creds, JSON.parse(JSON.stringify(first.state.creds, library.BufferJSON.replacer), library.BufferJSON.reviver));
  const { aB, Ab } = await again.state.keys.get("session", ["aB", "Ab", "none"]);
  assert.deepEqual([[...aB], [...Ab], Object.keys(await again.state.keys.get("pre-key", ["0", "811", "812"]))], [[1, 255], [2], ["0", "811"]]);
  assert.deepEqual([...(await again.state.keys.get("app-state-sync-key", ["x/+="]))["x/+="].keyData!], [9]);
  await again.state.keys.set({ session: { aB: null } });
  assert.deepEqual(Object.keys(await again.state.keys.get("session", ["aB", "Ab"])), ["Ab"]);
  await prisma.whatsappLogin.deleteMany();
});
