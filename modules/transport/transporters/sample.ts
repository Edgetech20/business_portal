import { VEHICLE_TYPES, type Transporter } from "./transporter.ts";

/** Invented transporters for `npm run db:seed` and the tests. */
const row = (n: number, letter: string, city: string, opening: number, lorries: number, active = true): Transporter => ({
  id: n,
  name: `Sample Transporter ${letter}`,
  contact: `Contact ${letter}`,
  phone: `80000000${String(n).padStart(2, "0")}`,
  city,
  address: "",
  gstin: `19BBBBB00${String(n).padStart(2, "0")}B1Z5`,
  pan: `BBBBB00${String(n).padStart(2, "0")}B`,
  opening,
  active,
  vehicles: Array.from({ length: lorries }, (_, i) => ({
    id: i + 1,
    number: `WB41${letter}${1000 + n * 10 + i}`,
    type: VEHICLE_TYPES[(n + i) % 3],
    tyres: [10, 12, 14][(n + i) % 3],
    tonnes: [16, 21, 28][(n + i) % 3],
    active: true,
  })),
  drivers: Array.from({ length: lorries }, (_, i) => ({
    id: i + 1,
    name: `Sample Driver ${letter}${i + 1}`,
    phone: `7000000${String(n * 10 + i).padStart(3, "0")}`,
    licence: `WB4120200000${String(n * 10 + i).padStart(3, "0")}`,
    active: true,
  })),
});
export const SAMPLE_TRANSPORTERS: Transporter[] = [
  row(1, "A", "Burdwan", 14200, 4),
  row(2, "B", "Durgapur", 24500, 2),
  row(3, "C", "Asansol", 47600, 3),
  row(4, "D", "Burdwan", 17300, 1),
  row(5, "E", "Kolkata", 22000, 3),
  row(6, "F", "Howrah", 0, 1, false),
  row(7, "G", "Durgapur", 15600, 2),
  row(8, "H", "Burdwan", 25000, 2),
];
