import { readContact } from "../../../modules/transport/contact.ts";
import { whyKeepParty, whyKeepTransporter } from "../../../modules/transport/ledger/ledger.ts";
import { formatVehicle, readDriver, readTransporter, readVehicle } from "../../../modules/transport/transporters/transporter.ts";
import { find, hasErrors, Refused, type Call, type Routes } from "../http.ts";

const others = <Row extends { id: number }>(rows: Row[], id: number) => rows.filter((one) => one.id !== id);

function readActive({ body }: Call) {
  const { ids, active } = body;
  if (!Array.isArray(ids) || !ids.every(Number.isInteger) || typeof active !== "boolean") throw new Refused(400, "Choose the records to change.");
  return { where: { id: { in: ids as number[] } }, data: { active } };
}
const noneSoFar = { id: 0 };

/** Parties, and transporters with their vehicles and drivers. A transporter's opening balance is set once, when it is added. */
export const contacts: Routes = {
  "POST /parties": async ({ form, db, lists }) => {
    const { contact, errors } = readContact(form, lists.parties, "party");
    return hasErrors(errors) ? { errors } : db.party.create({ data: contact, select: { id: true } });
  },
  "PUT /parties/:id": async ({ ids: [id], form, db, lists }) => {
    find(lists.parties, id);
    const { contact: data, errors } = readContact(form, others(lists.parties, id), "party");
    return hasErrors(errors) ? { errors } : db.party.update({ where: { id }, data, select: { id: true } });
  },
  "PUT /parties/active": async (call) => {
    await call.db.party.updateMany(readActive(call));
    return noneSoFar;
  },
  "DELETE /parties/:id": async ({ ids: [id], db, lists: { parties, trips } }) => {
    const reason = whyKeepParty(find(parties, id), trips);
    if (reason) throw new Refused(409, reason);
    return db.party.delete({ where: { id }, select: { id: true } });
  },

  "POST /transporters": async ({ form, db, lists }) => {
    const { details, errors } = readTransporter(form, lists.transporters);
    return hasErrors(errors) ? { errors } : db.transporter.create({ data: details, select: { id: true } });
  },
  "PUT /transporters/:id": async ({ ids: [id], form, db, lists }) => {
    find(lists.transporters, id);
    const { details: { opening: _, ...data }, errors } = readTransporter(form, others(lists.transporters, id));
    return hasErrors(errors) ? { errors } : db.transporter.update({ where: { id }, data, select: { id: true } });
  },
  "PUT /transporters/active": async (call) => {
    await call.db.transporter.updateMany(readActive(call));
    return noneSoFar;
  },
  "DELETE /transporters/:id": async ({ ids: [id], db, lists: { transporters, trips, payments } }) => {
    const reason = whyKeepTransporter(find(transporters, id), trips, payments);
    if (reason) throw new Refused(409, reason);
    return db.transporter.delete({ where: { id }, select: { id: true } });
  },

  "POST /transporters/:id/vehicles": async ({ ids: [transporterId], form, db, lists: { transporters } }) => {
    const { vehicle, errors } = readVehicle(form, undefined, find(transporters, transporterId), transporters);
    return hasErrors(errors) ? { errors } : db.vehicle.create({ data: { ...vehicle, transporterId }, select: { id: true } });
  },
  "PUT /transporters/:id/vehicles/:id": async ({ ids: [transporterId, id], form, db, lists: { transporters } }) => {
    const transporter = find(transporters, transporterId);
    find(transporter.vehicles, id);
    const { vehicle, errors } = readVehicle(form, id, transporter, transporters);
    return hasErrors(errors) ? { errors } : db.vehicle.update({ where: { id }, data: vehicle, select: { id: true } });
  },
  "DELETE /transporters/:id/vehicles/:id": async ({ ids: [transporterId, id], db, lists: { transporters, trips } }) => {
    const { number } = find(find(transporters, transporterId).vehicles, id);
    if (trips.some(({ vehicle }) => vehicle === number)) throw new Refused(409, `${formatVehicle(number)} is on a booking, so it cannot be deleted.`);
    return db.vehicle.delete({ where: { id }, select: { id: true } });
  },

  "POST /transporters/:id/drivers": async ({ ids: [transporterId], form, db, lists: { transporters } }) => {
    const { driver, errors } = readDriver(form, undefined, find(transporters, transporterId), transporters);
    return hasErrors(errors) ? { errors } : db.driver.create({ data: { ...driver, transporterId }, select: { id: true } });
  },
  "PUT /transporters/:id/drivers/:id": async ({ ids: [transporterId, id], form, db, lists: { transporters } }) => {
    const transporter = find(transporters, transporterId);
    find(transporter.drivers, id);
    const { driver, errors } = readDriver(form, id, transporter, transporters);
    return hasErrors(errors) ? { errors } : db.driver.update({ where: { id }, data: driver, select: { id: true } });
  },
  "DELETE /transporters/:id/drivers/:id": async ({ ids: [transporterId, id], db, lists: { transporters, trips } }) => {
    const { name } = find(find(transporters, transporterId).drivers, id);
    if (trips.some(({ driverId }) => driverId === id)) throw new Refused(409, `${name} is on a booking, so this driver cannot be deleted.`);
    return db.driver.delete({ where: { id }, select: { id: true } });
  },
};
