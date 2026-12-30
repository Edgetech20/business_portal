import { code, readPhone, text, type Errors } from "../transport/contact.ts";
import { PLATE } from "../transport/transporters/transporter.ts";
import { sizesOf, type Size, type Texts } from "./content.ts";

/** The smallest lorry that carries this much, or the largest there is. */
export const sizeFor = (tonnes: number, sizes: Size[]) => sizes.find((size) => size.tonnes >= tonnes) ?? sizes.at(-1)!;

type Form = Record<string, string>;
const MAX = 60;

/** Checks a load someone asks for. */
export function readLoad(form: Form, texts: Texts) {
  const errors: Errors = {};
  const [from, to, material, name, tonnes] = [text(form, "from"), text(form, "to"), text(form, "material"), text(form, "name"), Number(form.tonnes)];
  const sizes = sizesOf(texts);
  if (!from) errors.from = "Enter the pickup town.";
  if (!to) errors.to = "Enter the drop town.";
  if (!material) errors.material = "Enter what you are sending.";
  if (!(Number.isInteger(tonnes) && tonnes >= 1 && tonnes <= sizes.at(-1)!.tonnes)) errors.tonnes = "Choose the weight.";
  if (!name) errors.name = "Enter your name.";
  const phone = readPhone(form, errors);
  for (const [key, value] of Object.entries({ from, to, material, name })) if (value.length > MAX) errors[key] = `Use up to ${MAX} letters.`;
  return { errors, load: { from, to, material, tonnes, tyres: sizeFor(tonnes, sizes).tyres, name, phone } };
}

/** Most lorry numbers in one offer. */
const MAX_NUMBERS = 20;
/** The lorry numbers in a text, however they are separated from each other. */
export const readNumbers = (typed: string) => typed.split(/[,;\n]+/).map((one) => code({ one }, "one")).filter(Boolean);

/** Checks the lorries an owner is offering. */
export function readOffer(form: Form) {
  const errors: Errors = {};
  const [name, lorries, numbers, town] = [text(form, "name"), Number(text(form, "lorries")), [...new Set(readNumbers(form.numbers ?? ""))], text(form, "town")];
  if (!name) errors.name = "Enter the owner's name.";
  const phone = readPhone(form, errors);
  if (!(Number.isInteger(lorries) && lorries >= 1 && lorries <= 999)) errors.lorries = "Enter how many lorries you have.";
  const wrong = numbers.find((number) => !PLATE.test(number));
  if (!numbers.length) errors.numbers = "Enter at least one lorry number, like WB 41 A 1234.";
  else if (wrong) errors.numbers = `${wrong.slice(0, 20)} is not a lorry number. Write them like WB 41 A 1234, with a comma between.`;
  else if (numbers.length > MAX_NUMBERS) errors.numbers = `Enter up to ${MAX_NUMBERS} numbers. Tell us the rest when we call.`;
  else if (!errors.lorries && numbers.length > lorries) errors.numbers = `You entered ${numbers.length} numbers for ${lorries} ${lorries === 1 ? "lorry" : "lorries"}.`;
  if (!town) errors.town = "Enter the town they stand in.";
  for (const [key, value] of Object.entries({ name, town })) if (value.length > MAX) errors[key] = `Use up to ${MAX} letters.`;
  return { errors, offer: { name, phone, lorries, numbers: numbers.join(","), town } };
}

/** Opens WhatsApp with the message typed in. Without a number, WhatsApp asks who to send it to. */
export const whatsapp = (message: string, phone: string) => `https://wa.me/${phone && `91${phone}`}?text=${encodeURIComponent(message)}`;
