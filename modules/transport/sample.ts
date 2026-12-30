import type { Party } from "./contact.ts";
import type { Rate } from "./brokerage/rates.ts";
import type { Expense } from "./expenses/expense.ts";
import { MODES, type Load, type Payment, type Trip } from "./ledger/ledger.ts";
import { SAMPLE_TRANSPORTERS } from "./transporters/sample.ts";

/** Invented records that `npm run db:seed` puts in an empty database. The tests use them too. */
const party = (n: number, letter: string, city: string, active = true): Party => ({
  id: n,
  name: `Sample Party ${letter}`,
  contact: `Contact ${letter}`,
  phone: `90000000${String(n).padStart(2, "0")}`,
  city,
  address: "",
  gstin: `19AAAAA00${String(n).padStart(2, "0")}A1Z5`,
  active,
});
export const SAMPLE_PARTIES: Party[] = [
  party(1, "A", "Burdwan"),
  party(2, "B", "Durgapur"),
  party(3, "C", "Asansol"),
  party(4, "D", "Kolkata"),
  party(5, "E", "Burdwan"),
  party(6, "F", "Durgapur"),
  party(7, "G", "Howrah"),
  party(8, "H", "Asansol"),
  party(9, "I", "Kolkata", false),
  party(10, "J", "Burdwan"),
  party(11, "K", "Siliguri"),
  party(12, "L", "Durgapur"),
];

/** Invented amounts. The client sets the real ones on the Brokerage Rates page. */
export const SAMPLE_RATES: Rate[] = [[6, 10, 800], [10, 19, 1000], [12, 25, 1500], [14, 30, 2000], [16, 35, 2500], [18, 40, 3000]].map(([tyres, tonnes, amount], i) => ({ id: i + 1, tyres, tonnes, amount }));

export const SAMPLE_EXPENSES: Expense[] = ([
  [1, "Office rent", "Sample Landlord", 12000, "Bank transfer", ""],
  [5, "Salaries", "Office staff", 24000, "Bank transfer", ""],
  [8, "Electricity", "", 3200, "UPI", ""],
  [10, "Phone and internet", "", 1400, "UPI", ""],
  [12, "Stationery", "Sample Stationers", 1850, "Cash", "Receipt books and printer paper"],
  [17, "Travel and fuel", "", 4200, "Cash", "Visits to parties in Durgapur"],
  [21, "Repairs", "Sample Electrician", 1650, "Cash", "Office wiring"],
] as [number, string, string, number, string, string][]).map(([day, category, paidTo, amount, mode, note], i) => ({ id: i + 1, date: `2026-12-${String(day).padStart(2, "0")}`, category, paidTo, amount, mode, reference: "", note }));

type Row = [id: number, day: number, party: number, transporter: number, to: string, brokerage: number, received: number, status: Trip["status"]];
const ROWS: Row[] = [
  [2208, 24, 5, 0, "Durgapur", 0, 0, "Pending"], // lorry not booked yet
  [2207, 24, 5, 1, "Kolkata", 2500, 1200, "In transit"],
  [2206, 24, 6, 2, "Asansol", 1500, 700, "In transit"],
  [2205, 24, 7, 3, "Howrah", 1100, 0, "Pending"],
  [2204, 23, 5, 4, "Durgapur", 1200, 600, "Completed"],
  [2203, 22, 8, 1, "Asansol", 900, 900, "Completed"],
  [2202, 22, 1, 5, "Siliguri", 3000, 1500, "Completed"],
  [2201, 21, 3, 7, "Kolkata", 2100, 1000, "Completed"],
  [2200, 20, 10, 8, "Durgapur", 1300, 1300, "Completed"],
  [2199, 19, 2, 3, "Howrah", 1700, 1700, "Completed"],
  [2198, 18, 4, 2, "Kolkata", 1200, 1200, "Completed"],
  [2197, 17, 12, 5, "Durgapur", 900, 900, "Completed"],
  [2196, 16, 1, 1, "Siliguri", 2700, 1300, "Completed"],
  [2195, 15, 11, 4, "Asansol", 800, 800, "Completed"],
  [2194, 14, 8, 7, "Kolkata", 2300, 2300, "Completed"],
];

/** A second load on a lorry, picked up on the way. */
const SECOND: Record<number, Load> = { 2202: { partyId: 2, material: "Rice", tonnes: 6, from: "Durgapur", to: "Malda", loadAt: "", unloadAt: "" } };

const MATERIALS = ["Cement", "Steel rods", "Rice"];
export const SAMPLE_TRIPS: Trip[] = ROWS.map(([id, day, partyId, transporterId, to, brokerage, , status]) => ({
  id, date: `2026-12-${day}`, transporterId, vehicle: SAMPLE_TRANSPORTERS[transporterId - 1]?.vehicles[0].number ?? "", driver: SAMPLE_TRANSPORTERS[transporterId - 1]?.vehicles[0].driver ?? "", driverPhone: SAMPLE_TRANSPORTERS[transporterId - 1]?.vehicles[0].driverPhone ?? "",
  brokerage, status,
  loads: [{ partyId, material: MATERIALS[id % 3], tonnes: 10 + (id % 4) * 2, from: "Burdwan", to, loadAt: "", unloadAt: "" }, ...(SECOND[id] ? [SECOND[id]] : [])],
  started: status === "Pending" ? "" : `2026-12-${day}`, delivered: status === "Completed" ? `2026-12-${Math.min(day + 1, 24)}` : "",
}));

/** Oldest first, with one entry for each amount received above. */
export const SAMPLE_PAYMENTS: Payment[] = ROWS.toReversed()
  .filter(([, , , , , , received]) => received > 0)
  .map(([trip, day, , transporterId, , , amount], i) => ({ id: i + 1, date: `2026-12-${day}`, transporterId, trip, amount, mode: MODES[i % 3], reference: "" }));
