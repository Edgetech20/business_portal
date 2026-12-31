import { today } from "../../../modules/transport/ledger/ledger.ts";
import { billRef, numberOf, readBill, seriesOf, totals, whyKeepBill } from "../../../modules/trading/bills/bill.ts";
import { readTradeContact, whyKeepContact } from "../../../modules/trading/contacts/contact.ts";
import type { Kind, Lists } from "../../../modules/trading/lists.ts";
import { canReverse, readTradePayment, receiptRef } from "../../../modules/trading/payments/payment.ts";
import { readProduct, whyKeepProduct } from "../../../modules/trading/products/product.ts";
import { readBusiness } from "../../../modules/trading/settings/business.ts";
import { aboutOf, letters, RULES } from "../../../modules/trading/whatsapp/message.ts";
import { addByHand, messageRoutes } from "../whatsapp/outbox.ts";
import { find, hasErrors, Refused, toDate, type Call as AnyCall, type Reply, type Routes } from "../http.ts";

type Call = AnyCall<Lists>;
const select = { id: true };

function readActive({ body: { ids, active } }: Call) {
  if (!Array.isArray(ids) || !ids.every(Number.isInteger) || typeof active !== "boolean") throw new Refused(400, "Choose the records to change.");
  return { where: { id: { in: ids as number[] } }, data: { active } };
}

async function addBill({ form, db, lists }: Call, kind: Kind): Promise<Reply> {
  const { bill, errors, customer } = readBill(form, kind, lists, today());
  // Money paid on the spot is saved with the bill
  const paid = form.paid?.trim() ? readTradePayment({ date: bill.date, amount: form.paid, mode: form.mode, reference: form.reference }, today()) : undefined;
  if (paid?.errors.amount) errors.paid = paid.errors.amount;
  else if (paid && !hasErrors(errors) && paid.payment.amount > totals(bill).total) errors.paid = "This is more than the bill. Record an advance under Payments.";
  if (paid?.errors.mode) errors.mode = paid.errors.mode;
  if (hasErrors(errors)) return { errors };

  const { items, ...details } = bill;
  if (customer) details.contactId = (await db.tradeContact.create({ data: customer, select })).id;
  const series = kind === "sale" ? seriesOf(bill.gst, bill.date) : null;
  // Changes run one at a time, so two bills cannot take the same number
  const serial = series ? ((await db.tradeBill.aggregate({ where: { series }, _max: { serial: true } }))._max.serial ?? 0) + 1 : null;
  const saved = await db.tradeBill.create({
    data: { ...details, date: toDate(bill.date), due: bill.due ? toDate(bill.due) : null, ...(series && serial && { series, serial, number: numberOf(series, serial) }), items: { create: items.map((item, i) => ({ ...item, place: i + 1 })) } },
    select,
  });
  if (paid) await db.tradePayment.create({ data: { ...paid.payment, date: toDate(paid.payment.date), contactId: details.contactId } });
  return saved;
}

export const trading: Routes<Lists> = {
  ...messageRoutes<Lists>("trading", RULES),
  // Without a template it is one of the portal's own suggestions
  "POST /messages": ({ form, db, lists }) => {
    const contact = find(lists.contacts, Number(form.contactId));
    const about = { contact, bill: lists.bills.find(({ id, contactId }) => id === Number(form.billId) && contactId === contact.id), payment: lists.payments.find(({ id, contactId }) => id === Number(form.paymentId) && contactId === contact.id) };
    const letter = Number(form.templateId)
      ? letters(find(lists.templates, Number(form.templateId)), about, lists, today())[0]
      : { templateId: 0, title: "Written by hand", name: contact.name, phone: contact.phone, text: "", about: aboutOf(about), contactId: contact.id, billId: about.bill?.id ?? null };
    return addByHand(db, "trading", letter?.phone === form.phone ? letter : undefined, form);
  },

  "POST /contacts": async ({ form, db, lists }) => {
    const { contact, errors } = readTradeContact(form, lists.contacts);
    return hasErrors(errors) ? { errors } : db.tradeContact.create({ data: contact, select });
  },
  "PUT /contacts/:id": async ({ ids: [id], form, db, lists }) => {
    const { contact, errors } = readTradeContact(form, lists.contacts, find(lists.contacts, id));
    return hasErrors(errors) ? { errors } : db.tradeContact.update({ where: { id }, data: contact, select });
  },
  "PUT /contacts/active": async (call) => {
    await call.db.tradeContact.updateMany(readActive(call));
    return { id: 0 };
  },
  "DELETE /contacts/:id": async ({ ids: [id], db, lists }) => {
    const reason = whyKeepContact(find(lists.contacts, id), lists);
    if (reason) throw new Refused(409, reason);
    return db.tradeContact.delete({ where: { id }, select });
  },

  "POST /products": async ({ form, db, lists }) => {
    const { product, errors } = readProduct(form, lists.products);
    return hasErrors(errors) ? { errors } : db.tradeProduct.create({ data: product, select });
  },
  "PUT /products/:id": async ({ ids: [id], form, db, lists }) => {
    find(lists.products, id);
    const { product, errors } = readProduct(form, lists.products.filter((one) => one.id !== id));
    return hasErrors(errors) ? { errors } : db.tradeProduct.update({ where: { id }, data: product, select });
  },
  "PUT /products/active": async (call) => {
    await call.db.tradeProduct.updateMany(readActive(call));
    return { id: 0 };
  },
  "DELETE /products/:id": async ({ ids: [id], db, lists }) => {
    const reason = whyKeepProduct(find(lists.products, id), lists.bills);
    if (reason) throw new Refused(409, reason);
    return db.tradeProduct.delete({ where: { id }, select });
  },

  "POST /sales": (call) => addBill(call, "sale"),
  "POST /purchases": (call) => addBill(call, "purchase"),
  "PUT /bills/:id": async ({ ids: [id], form, db, lists }) => {
    const current = find(lists.bills, id);
    if (current.cancelled) throw new Refused(409, `${billRef(current)} is cancelled, so it cannot be changed.`);
    const { bill: { items, ...details }, errors, customer } = readBill(form, current.kind, lists, today(), current);
    if (hasErrors(errors)) return { errors };
    if (customer) details.contactId = (await db.tradeContact.create({ data: customer, select })).id;
    await db.tradeBillItem.deleteMany({ where: { billId: id } });
    return db.tradeBill.update({ where: { id }, data: { ...details, date: toDate(details.date), due: details.due ? toDate(details.due) : null, items: { create: items.map((item, i) => ({ ...item, place: i + 1 })) } }, select });
  },
  "POST /bills/:id/cancel": async ({ ids: [id], db, lists }) => {
    const bill = find(lists.bills, id);
    if (bill.cancelled) throw new Refused(409, `${billRef(bill)} is already cancelled.`);
    const reason = whyKeepBill(bill, lists.bills);
    if (reason) throw new Refused(409, reason);
    return db.tradeBill.update({ where: { id }, data: { cancelled: true }, select });
  },
  // Balances are worked out from what is left, so nothing else has to change
  "DELETE /bills/:id": async ({ ids: [id], db, lists }) => {
    const reason = whyKeepBill(find(lists.bills, id), lists.bills);
    if (reason) throw new Refused(409, reason);
    return db.tradeBill.delete({ where: { id }, select });
  },

  "POST /payments": async ({ form, db, lists }) => {
    const contact = lists.contacts.find(({ id }) => id === Number(form.contactId));
    const { payment, errors } = readTradePayment(form, today());
    if (!contact) errors.contactId = "Choose who the payment is with.";
    if (!contact || hasErrors(errors)) return { errors };
    return db.tradePayment.create({ data: { ...payment, date: toDate(payment.date), contactId: contact.id }, select });
  },
  "POST /payments/:id/reverse": async ({ ids: [id], db, lists: { payments } }) => {
    const payment = find(payments, id);
    if (!canReverse(payment, payments)) throw new Refused(409, `${receiptRef(id)} is already reversed.`);
    const { contactId, amount, mode } = payment;
    return db.tradePayment.create({ data: { contactId, mode, amount: -amount, date: toDate(today()), reference: "", reversesId: id }, select });
  },
  // Its reversal goes with it. Deleting only the reversal makes the payment count again
  "DELETE /payments/:id": async ({ ids: [id], db, lists: { payments } }) => {
    find(payments, id);
    await db.tradePayment.deleteMany({ where: { reversesId: id } });
    return db.tradePayment.delete({ where: { id }, select });
  },

  "PUT /business": async ({ form, db }) => {
    const { business, errors } = readBusiness(form);
    return hasErrors(errors) ? { errors } : db.tradeBusiness.upsert({ where: { id: 1 }, create: { id: 1, ...business }, update: business, select });
  },
};
