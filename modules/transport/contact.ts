/** What parties and transporters have in common. */
export type Contact = {
  id: number;
  name: string;
  contact: string;
  phone: string;
  city: string;
  address: string;
  gstin: string;
  active: boolean;
};

/** A company that gives transport orders. It owes Joy Guru nothing: the brokerage comes from the transporter. */
export type Party = Contact;
export type Side = "party" | "transporter";

export type Errors = Record<string, string>;
type Form = Record<string, string>;

export const text = (form: Form, key: string) => (form[key] ?? "").trim().replace(/\s+/g, " ");
/** Upper case without spaces or dashes, for GSTIN, PAN, vehicle and licence numbers. */
export const code = (form: Form, key: string) => text(form, key).replace(/[\s-]/g, "").toUpperCase();
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Reads a mobile number typed with +91, a leading 0, spaces or dashes. */
export function readPhone(form: Form, errors: Errors) {
  const phone = text(form, "phone").replace(/[\s-]/g, "").replace(/^(\+91|91(?=\d{10}$)|0)/, "");
  if (!phone) errors.phone = "Enter a phone number.";
  else if (!/^[6-9]\d{9}$/.test(phone)) errors.phone = "Enter a 10-digit mobile number.";
  return phone;
}

export const formatPhone = (phone: string) => phone.replace(/(\d{5})(\d{5})/, "$1 $2");

/** Checks the form as typed. Returns the tidied details, and a message for each field that needs fixing. */
export function readContact(form: Form, others: Contact[], noun: string) {
  const errors: Errors = {};
  const contact: Omit<Contact, "id"> = {
    name: text(form, "name"),
    contact: text(form, "contact"),
    phone: readPhone(form, errors),
    city: text(form, "city"),
    address: text(form, "address"),
    gstin: code(form, "gstin"),
    active: form.active !== "no",
  };
  if (!contact.name) errors.name = `Enter the ${noun} name.`;
  else if (others.some(({ name }) => same(name, contact.name))) errors.name = `A ${noun} with this name already exists.`;

  if (!contact.city) errors.city = "Enter the city.";

  if (contact.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(contact.gstin)) errors.gstin = "Enter a valid 15-character GSTIN.";
  else {
    const owner = contact.gstin && others.find(({ gstin }) => gstin === contact.gstin);
    if (owner) errors.gstin = `${owner.name} already uses this GSTIN.`;
  }

  return { contact, errors };
}
