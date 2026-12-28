import { code, text, type Errors } from "../transport/contact.ts";
import { formatVehicle, PLATE, TYRES } from "../transport/transporters/transporter.ts";
import { sizesOf, type Size, type Texts } from "./content.ts";

/** The smallest lorry that carries this much, or the largest there is. */
export const sizeFor = (tonnes: number, sizes: Size[]) => sizes.find((size) => size.tonnes >= tonnes) ?? sizes.at(-1)!;

type Form = Record<string, string>;
const weight = (tonnes: number) => `${tonnes} ${tonnes === 1 ? "tonne" : "tonnes"}`;

/** Checks a load and writes the message for it. */
export function readLoad(form: Form, texts: Texts) {
  const errors: Errors = {};
  const [from, to, material, tonnes] = [text(form, "from"), text(form, "to"), text(form, "material"), Number(form.tonnes)];
  if (!from) errors.from = "Enter the pickup town.";
  if (!to) errors.to = "Enter the drop town.";
  if (!material) errors.material = "Enter what you are sending.";
  return { errors, message: `${texts.loadGreeting}\n\nFrom: ${from}\nTo: ${to}\nMaterial: ${material}\nWeight: ${weight(tonnes)} (${sizeFor(tonnes, sizesOf(texts)).tyres}-tyre lorry)` };
}

/** Checks a lorry its owner is offering and writes the message for it. */
export function readLorry(form: Form, texts: Texts) {
  const errors: Errors = {};
  const [number, tyres, town] = [code(form, "number"), Number(form.tyres), text(form, "town")];
  if (!PLATE.test(number)) errors.number = "Enter the lorry number, like WB 41 A 1234.";
  if (!TYRES.includes(tyres)) errors.tyres = "Choose the number of tyres.";
  if (!town) errors.town = "Enter the town it stands in.";
  return { errors, message: `${texts.lorryGreeting}\n\nLorry: ${formatVehicle(number)}\nTyres: ${tyres}\nStands in: ${town}` };
}

/** Opens WhatsApp with the message typed in. Without a number, WhatsApp asks who to send it to. */
export const whatsapp = (message: string, phone: string) => `https://wa.me/${phone && `91${phone}`}?text=${encodeURIComponent(message)}`;
