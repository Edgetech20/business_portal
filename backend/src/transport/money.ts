import { readRate } from "../../../modules/transport/brokerage/rates.ts";
import { readExpense } from "../../../modules/transport/expenses/expense.ts";
import { canReverse, openItems, paymentRef, readPayment, reversal, today, type Payment } from "../../../modules/transport/ledger/ledger.ts";
import { find, hasErrors, Refused, toDate, type Call, type Routes } from "../http.ts";

const addPayment = (db: Call["db"], { trip, date, reverses, ...rest }: Omit<Payment, "id">) =>
  db.payment.create({
    data: { ...rest, date: toDate(date), tripId: trip || null, reversesId: reverses ?? null },
    select: { id: true },
  });

async function saveExpense({ form, db, lists }: Call, id?: number) {
  if (id) find(lists.expenses, id);
  const { expense, errors } = readExpense(form, today());
  if (hasErrors(errors)) return { errors };
  const data = { ...expense, date: toDate(expense.date) };
  const select = { id: true };
  return id ? db.expense.update({ where: { id }, data, select }) : db.expense.create({ data, select });
}

async function saveRate({ form, db, lists: { rates } }: Call, id?: number) {
  if (id) find(rates, id);
  const { rate, errors } = readRate(form, rates.filter((one) => one.id !== id));
  if (hasErrors(errors)) return { errors };
  const select = { id: true };
  return id ? db.rate.update({ where: { id }, data: rate, select }) : db.rate.create({ data: rate, select });
}

export const money: Routes = {
  // Brokerage from a transporter. `trip` says what it is for; trip is 0 for the opening balance
  "POST /payments": async ({ form, db, lists: { transporters, trips, payments } }) => {
    const transporter = transporters.find(({ id }) => id === Number(form.transporterId));
    if (!transporter) return { errors: { transporterId: "Choose the transporter." } };
    const trip = Number(form.trip);
    const item = openItems(transporter, trips, payments).find((one) => one.trip === trip);
    if (!item) throw new Refused(409, "Nothing is left to receive here. It may have been recorded already.");
    const { payment, errors } = readPayment(form, item.due, today());
    return hasErrors(errors) ? { errors } : addPayment(db, { ...payment, transporterId: transporter.id, trip });
  },
  "POST /payments/:id/reverse": async ({ ids: [id], db, lists: { payments } }) => {
    const payment = find(payments, id);
    if (!canReverse(payment, payments)) throw new Refused(409, `${paymentRef(id)} is already reversed.`);
    const { id: _, ...entry } = { id, ...reversal(payment, today()) };
    return addPayment(db, entry);
  },

  "POST /expenses": (call) => saveExpense(call),
  "PUT /expenses/:id": (call) => saveExpense(call, call.ids[0]),
  "DELETE /expenses/:id": async ({ ids: [id], db }) => db.expense.delete({ where: { id }, select: { id: true } }),

  "POST /rates": (call) => saveRate(call),
  "PUT /rates/:id": (call) => saveRate(call, call.ids[0]),
  "DELETE /rates/:id": async ({ ids: [id], db }) => db.rate.delete({ where: { id }, select: { id: true } }),
};
