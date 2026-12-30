import { code, readContact, readPhone, text, type Contact, type Errors } from "../contact.ts";

export const VEHICLE_TYPES = ["Open body", "Container", "Trailer", "Tipper", "Bulker", "Tanker"];
export const TYRES = [4, 6, 10, 12, 14, 16, 18, 22];
export const TYRE_OPTIONS: [string, string][] = [["", "Choose tyres"], ...TYRES.map((tyres): [string, string] => [String(tyres), `${tyres} tyres`])];

export type Vehicle = { id: number; number: string; type: string; tyres: number; tonnes: number; /** Who drives it. Empty when not known. */ driver: string; driverPhone: string; licence: string; active: boolean };
/** Someone lorries are booked from, who pays the brokerage. `opening` is the brokerage they already owed when added, in whole rupees. */
export type Transporter = Contact & { pan: string; opening: number; vehicles: Vehicle[] };

type Form = Record<string, string>;
/** State series such as WB 41 A 1234, and the all-India BH series such as 22 BH 1234 AA. */
export const PLATE = /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/;

export function readTransporter(form: Form, others: Transporter[]) {
  const { contact, errors } = readContact(form, others, "transporter");
  // Characters 3 to 12 of a GSTIN are the PAN
  const fromGstin = errors.gstin ? "" : contact.gstin.slice(2, 12);
  const pan = code(form, "pan") || fromGstin;
  if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) errors.pan = "Enter a valid 10-character PAN.";
  else if (fromGstin && pan !== fromGstin) errors.pan = "This PAN does not match the GSTIN.";
  const opening = Number(text(form, "opening").replace(/,/g, "") || 0);
  if (!Number.isInteger(opening) || opening < 0) errors.opening = "Enter a whole amount in rupees.";
  return { details: { ...contact, pan, opening }, errors };
}

/** A lorry can belong to one transporter only, so repeats are checked across all of them. Its driver is optional, and can drive several of their lorries. */
export function readVehicle(form: Form, id: number | undefined, transporter: Transporter, all: Transporter[]) {
  const errors: Errors = {};
  const vehicle = {
    number: code(form, "number"), type: text(form, "type"), tyres: Number(form.tyres), tonnes: Number(text(form, "tonnes")),
    driver: text(form, "driver"), driverPhone: readDriverPhone(form, errors), licence: code(form, "licence"), active: form.active !== "no",
  };
  if (!vehicle.number) errors.number = "Enter the vehicle number.";
  else if (!PLATE.test(vehicle.number)) errors.number = "Enter a valid number, like WB 41 A 1234.";
  else {
    const owner = all.find((one) => one.vehicles.some((other) => other.number === vehicle.number && !(one.id === transporter.id && other.id === id)));
    if (owner) errors.number = `This vehicle is already under ${owner.name}.`;
  }
  if (!VEHICLE_TYPES.includes(vehicle.type)) errors.type = "Choose the type.";
  if (!TYRES.includes(vehicle.tyres)) errors.tyres = "Choose the number of tyres.";
  if (!(vehicle.tonnes > 0 && vehicle.tonnes <= 100)) errors.tonnes = "Enter the capacity in tonnes, up to 100.";
  if (!vehicle.driver && (vehicle.driverPhone || vehicle.licence)) errors.driver = "Enter the driver name.";
  if (vehicle.licence && !/^[A-Z]{2}\d{2}[A-Z0-9]{8,12}$/.test(vehicle.licence)) errors.licence = "Enter a valid licence number, like WB41 20200012345.";
  else {
    const owner = vehicle.licence && all.find((one) => one.id !== transporter.id && one.vehicles.some(({ licence }) => licence === vehicle.licence));
    if (owner) errors.licence = `This licence is already under ${owner.name}.`;
  }
  return { vehicle, errors };
}

/** A driver's phone can be left empty. */
export function readDriverPhone(form: Form, errors: Errors) {
  if (!text(form, "driverPhone")) return "";
  const found: Errors = {};
  const phone = readPhone({ phone: form.driverPhone }, found);
  if (found.phone) errors.driverPhone = found.phone;
  return phone;
}

/** The lorry with this number, typed with or without spaces, and whose it is. */
export function findLorry(typed: string, transporters: Transporter[]) {
  const number = code({ typed }, "typed");
  for (const transporter of transporters) {
    const vehicle = transporter.vehicles.find((one) => one.number === number);
    if (vehicle) return { transporter, vehicle };
  }
}

/** WB41A1234 as WB 41 A 1234 */
export const formatVehicle = (number: string) => (number.match(/[A-Z]+|\d+/g) ?? []).join(" ");
