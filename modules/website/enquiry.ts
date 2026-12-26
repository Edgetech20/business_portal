import { code, text, type Errors } from "../transport/contact.ts";
import { formatVehicle, PLATE, TYRES } from "../transport/transporters/transporter.ts";

/** Shown on the website. Fill these in before it goes live; whatever is empty is left out of the page. */
export const OFFICE = {
  phone: "7797548849", // 10 digits, for calls and WhatsApp
  email: "",
  address: "Burdwan, West Bengal",
};

/** Usual load for a lorry with this many tyres. */
export const SIZES = [
  { tyres: 6, tonnes: 10 },
  { tyres: 10, tonnes: 19 },
  { tyres: 12, tonnes: 25 },
  { tyres: 14, tonnes: 30 },
  { tyres: 16, tonnes: 35 },
  { tyres: 18, tonnes: 40 },
];
export const HEAVIEST = SIZES.at(-1)!.tonnes;
export const sizeFor = (tonnes: number) => SIZES.find((size) => size.tonnes >= tonnes) ?? SIZES.at(-1)!;

type Form = Record<string, string>;
const weight = (tonnes: number) => `${tonnes} ${tonnes === 1 ? "tonne" : "tonnes"}`;

/** Checks a load and writes the message for it. */
export function readLoad(form: Form) {
  const errors: Errors = {};
  const [from, to, material, tonnes] = [text(form, "from"), text(form, "to"), text(form, "material"), Number(form.tonnes)];
  if (!from) errors.from = "Enter the pickup town.";
  if (!to) errors.to = "Enter the drop town.";
  if (!material) errors.material = "Enter what you are sending.";
  return { errors, message: `Hello Joy Guru Transport, I need a lorry.\n\nFrom: ${from}\nTo: ${to}\nMaterial: ${material}\nWeight: ${weight(tonnes)} (${sizeFor(tonnes).tyres}-tyre lorry)` };
}

/** Checks a lorry its owner is offering and writes the message for it. */
export function readLorry(form: Form) {
  const errors: Errors = {};
  const [number, tyres, town] = [code(form, "number"), Number(form.tyres), text(form, "town")];
  if (!PLATE.test(number)) errors.number = "Enter the lorry number, like WB 41 A 1234.";
  if (!TYRES.includes(tyres)) errors.tyres = "Choose the number of tyres.";
  if (!town) errors.town = "Enter the town it stands in.";
  return { errors, message: `Hello Joy Guru Transport, I have a lorry for loads.\n\nLorry: ${formatVehicle(number)}\nTyres: ${tyres}\nStands in: ${town}` };
}

/** Opens WhatsApp with the message typed in. Without a number, WhatsApp asks who to send it to. */
export const whatsapp = (message: string, phone = OFFICE.phone) => `https://wa.me/${phone && `91${phone}`}?text=${encodeURIComponent(message)}`;
