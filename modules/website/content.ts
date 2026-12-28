import { formatPhone, readPhone, text, type Errors } from "../transport/contact.ts";
import { cleanDesign, problemsIn, safeLink, type Design } from "./design.ts";

type Text = { label: string; value: string; max: number; /** A box of several lines. */ long?: true; /** Heading it stands under in the editor. */ under?: string };
const line = (label: string, value: string, max = 60): Text => ({ label, value, max });
const words = (label: string, value: string, max = 300): Text => ({ label, value, max, long: true });

/** Puts texts under one heading in the editor. */
const under = <Some extends Record<string, Text>>(heading: string, texts: Some) => Object.fromEntries(Object.entries(texts).map(([key, one]) => [key, { ...one, under: heading }])) as Some;

/** Every text on the website, by the tab it is edited in, with the wording used until it is changed. */
export const TEXTS = {
  contact: {
    ...under("Enquiries from the website", { phone: line("WhatsApp number they go to", "7797548849", 16) }),
    ...under("Footer", {
      footerName: line("Company name", "Joy Guru Transport", 80),
      footerAbout: words("About the company", "Lorry booking for your load, from Burdwan, West Bengal.", 300),
      footerLinks: line("Heading over the links", "Quick links", 30),
      footerReach: line("Heading over phone and email", "Reach us", 30),
      footerOffice: line("Heading over the address", "Office", 30),
      footerNote: line("Last line, after the year", "Joy Guru Transport. All rights reserved.", 120),
    }),
  },
  top: {
    ...under("First screen", {
      homeTitle: line("Heading", "Tell us the load. We bring the lorry.", 80),
      homeText: words("Text", "Joy Guru Transport in Burdwan finds and books the right lorry for your goods and your route."),
      homeButton: line("Button", "Plan this load", 30),
      scrollHint: line("Scroll hint", "Scroll to drive", 30),
      startName: line("Name of the first stop", "Yard", 20),
    }),
    ...under("Second stop", {
      loadingName: line("Name", "Loading", 20),
      loadingTitle: line("Heading", "It comes to your gate", 80),
      loadingText: words("Text", "We book a lorry of the right size from a transporter and send it to your pickup point."),
    }),
    ...under("Third stop", {
      roadName: line("Name", "On the road", 20),
      roadTitle: line("Heading", "Day or night, it keeps moving", 80),
      roadText: words("Text", "A small load can share the lorry with others. Each one keeps its own pickup and its own drop."),
    }),
    ...under("Last stop", {
      deliveredName: line("Name", "Delivered", 20),
      deliveredTitle: line("Heading", "Unloaded where you said", 80),
      deliveredText: words("Text", "You pay the freight straight to the transporter. Our brokerage comes from them, not from you."),
    }),
  },
  plan: {
    ...under("Form", {
      planTitle: line("Heading", "Plan your load", 80),
      planText: words("Text", "Fill it in and send it to us on WhatsApp. We find the lorry and reply."),
      materialHint: line("Example materials", "Rice, steel, tiles, machinery"),
      planButton: line("Send button", "Send on WhatsApp", 40),
    }),
    ...under("Towns shown first", { fromTown: line("Pickup", "Burdwan"), toTown: line("Drop", "Patna") }),
    ...under("Tonnes each lorry carries", {
      tonnes6: line("6 tyres", "10", 3),
      tonnes10: line("10 tyres", "19", 3),
      tonnes12: line("12 tyres", "25", 3),
      tonnes14: line("14 tyres", "30", 3),
      tonnes16: line("16 tyres", "35", 3),
      tonnes18: line("18 tyres", "40", 3),
    }),
    ...under("WhatsApp message", { loadGreeting: line("First line", "Hello Joy Guru Transport, I need a lorry.", 120) }),
  },
  owners: {
    ...under("Form", {
      ownersTitle: line("Heading", "Own a lorry? Carry our loads.", 80),
      ownersText: words("Text", "Brokerage is one fixed amount for the trip, set by the size of the lorry. The freight comes to you straight from the company."),
      ownersButton: line("Send button", "Send my lorry on WhatsApp", 40),
      hornButton: line("Horn button", "Sound the horn", 30),
    }),
    ...under("WhatsApp message", { lorryGreeting: line("First line", "Hello Joy Guru Transport, I have a lorry for loads.", 120) }),
  },
  shown: { showPlan: line("Plan a load", "yes", 3), showOwners: line("Lorry owners", "yes", 3), showQuestions: line("Questions", "yes", 3) },
  names: {
    ...under("Menu", {
      menuOwners: line("Lorry owners link", "Lorry owners", 20),
      menuQuestions: line("Questions link", "Questions", 20),
      menuContact: line("Contact link", "Contact", 20),
      menuPlan: line("Button", "Plan a load", 20),
    }),
    ...under("Questions", { questionsTitle: line("Heading over the questions", "Plain answers before you book", 80) }),
    ...under("Google", {
      googleTitle: line("Title", "Joy Guru Transport, Burdwan: lorry booking for your load", 100),
      googleText: words("Description", "Tell us the pickup, the drop, the goods and the weight. Joy Guru Transport in Burdwan, West Bengal, books the right lorry for it."),
    }),
  },
};
type Groups = typeof TEXTS;
/** Whether a part is on the website, saved with the texts as "yes" or "no". */
export const isOn = (value: string) => value !== "no";
export type Group = keyof Groups;
type KeysOf<One> = One extends unknown ? keyof One : never;
export type Texts = Record<KeysOf<Groups[Group]>, string>;

export type Question = { id: number; question: string; answer: string };
/** A section the owner made. The title names it in the editor, the menu and the footer. */
export type Section = { id: number; title: string; design: Design; /** Off keeps it in the editor only. */ active: boolean };

type ContactKind = { name: string; icon: string; /** Where it stands in the footer. */ column: "reach" | "office" | "social"; example: string; long?: true };
/** Every kind of contact detail. There can be as many of each as wanted. */
export const CONTACTS = {
  phone: { name: "Phone", icon: "phone", column: "reach", example: "98765 43210" },
  whatsapp: { name: "WhatsApp", icon: "message", column: "reach", example: "98765 43210" },
  email: { name: "Email", icon: "mail", column: "reach", example: "office@example.com" },
  address: { name: "Address", icon: "pin", column: "office", example: "Street, town, state, PIN", long: true },
  hours: { name: "Working hours", icon: "clock", column: "office", example: "Monday to Saturday, 9 am to 7 pm", long: true },
  map: { name: "Google Maps link", icon: "route", column: "office", example: "https://maps.app.goo.gl/..." },
  gst: { name: "GSTIN", icon: "invoice", column: "office", example: "15 letters and numbers" },
  other: { name: "Other", icon: "report", column: "office", example: "Anything else, such as a licence number", long: true },
  facebook: { name: "Facebook", icon: "globe", column: "social", example: "https://www.facebook.com/..." },
  instagram: { name: "Instagram", icon: "globe", column: "social", example: "https://www.instagram.com/..." },
  youtube: { name: "YouTube", icon: "globe", column: "social", example: "https://www.youtube.com/..." },
  linkedin: { name: "LinkedIn", icon: "globe", column: "social", example: "https://www.linkedin.com/..." },
} satisfies Record<string, ContactKind>;
export type Contact = { id: number; kind: keyof typeof CONTACTS; label: string; value: string };
const MOBILE = /^[6-9]\d{9}$/;
const isLink = (kind: Contact["kind"]) => kind === "map" || CONTACTS[kind].column === "social";
export const contactText = ({ kind, value }: Contact) => (kind === "phone" || kind === "whatsapp" ? (MOBILE.test(value) ? formatPhone(value) : value) : value);
/** What a click on it opens. Nothing for an address or hours. */
export const contactHref = ({ kind, value }: Contact) =>
  kind === "phone" ? `tel:${MOBILE.test(value) ? `+91${value}` : value.replace(/[^\d+]/g, "")}` : kind === "whatsapp" ? `https://wa.me/91${value}` : kind === "email" ? `mailto:${value}` : isLink(kind) ? safeLink(value) || undefined : undefined;

export type Site = { texts: Texts; contacts: Contact[]; questions: Question[]; sections: Section[] };

/** Shown when nothing was changed, or the portal cannot be reached. */
export const ORIGINAL: Site = {
  texts: Object.fromEntries(Object.values(TEXTS).flatMap((group) => Object.entries(group).map(([key, { value }]) => [key, value]))) as Texts,
  contacts: [{ id: 1, kind: "phone", label: "Office", value: "7797548849" }, { id: 2, kind: "address", label: "", value: "Burdwan, West Bengal" }],
  questions: [
    { id: 1, question: "What do you need from me?", answer: "Where to pick up, where to drop, what the goods are and how heavy. A call or a WhatsApp message is enough." },
    { id: 2, question: "Who do I pay?", answer: "The transporter whose lorry carries your goods. The freight is settled between the two of you." },
    { id: 3, question: "What does Joy Guru charge me?", answer: "Nothing. The transporter pays our brokerage for the booking." },
    { id: 4, question: "What if my load does not fill a lorry?", answer: "It can share one. A lorry can take up to six loads, each with its own pickup and drop." },
  ],
  sections: [],
};

type Form = Record<string, string>;
const TYRES = [6, 10, 12, 14, 16, 18] as const;
export type Size = { tyres: number; tonnes: number };
/** Usual load for each lorry, lightest first. */
export const sizesOf = (texts: Texts): Size[] => TYRES.map((tyres) => ({ tyres, tonnes: Number(texts[`tonnes${tyres}`]) }));

/** Checks the texts of one tab. */
export function readTexts(form: Form) {
  const errors: Errors = {};
  const texts: Partial<Texts> = {};
  const group = Object.hasOwn(TEXTS, form.group ?? "") ? TEXTS[form.group as Group] : {};
  for (const [name, { max }] of Object.entries(group) as [keyof Texts, Text][]) {
    texts[name] = name === "phone" ? readPhone(form, errors) : text(form, name);
    if (!texts[name]) errors[name] ??= "This cannot be empty.";
    if (texts[name]!.length > max) errors[name] = `Use up to ${max} letters.`;
  }
  if (form.group === "shown") for (const [name, value] of Object.entries(texts)) if (value !== "yes" && value !== "no") errors[name] = "Choose yes or no.";
  let before = 0;
  for (const tyres of form.group === "plan" ? TYRES : []) {
    const [name, tonnes] = [`tonnes${tyres}` as const, Number(texts[`tonnes${tyres}`])];
    if (!Number.isInteger(tonnes) || tonnes < 1 || tonnes > 100) errors[name] = "Enter whole tonnes, from 1 to 100.";
    else if (tonnes <= before) errors[name] = "This has to be more than the smaller lorry.";
    before = tonnes;
  }
  return { texts, errors };
}

export function readQuestion(form: Form) {
  const errors: Errors = {};
  const question = { question: text(form, "question"), answer: text(form, "answer") };
  if (!question.question) errors.question = "Enter the question.";
  if (!question.answer) errors.answer = "Enter the answer.";
  if (question.question.length > 150) errors.question = "Use up to 150 letters.";
  return { question, errors };
}

export function readSection(form: Form, given: unknown) {
  const design = cleanDesign(given);
  const errors: Errors = problemsIn(design);
  const title = text(form, "title");
  if (!title) errors.title = "Enter a name for the section.";
  if (title.length > 60) errors.title = "Use up to 60 letters.";
  return { section: { title, design: JSON.stringify(design) }, errors };
}

export function readDetail(form: Form) {
  const errors: Errors = {};
  const kind = Object.hasOwn(CONTACTS, form.kind ?? "") ? (form.kind as Contact["kind"]) : "other";
  // An address or hours can have several lines
  let value = (form.value ?? "").split("\n").map((one) => text({ one }, "one")).filter(Boolean).join("long" in CONTACTS[kind] ? "\n" : " ");
  if (!value) errors.value = "This cannot be empty.";
  else if (kind === "phone" || kind === "whatsapp") {
    const found: Errors = {};
    const mobile = readPhone({ phone: value }, found);
    if (!found.phone) value = mobile;
    else if (kind === "whatsapp") errors.value = found.phone;
    // Office lines and toll-free numbers stay as they are typed
    else if (!/^\+?[\d\s()-]+$/.test(value) || !/^\d{8,14}$/.test(value.replace(/\D/g, "")) || value.length > 25) errors.value = "Enter a phone number, with the area code for an office line.";
  } else if (kind === "email" && (value.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) errors.value = "Enter a valid email address.";
  else if (isLink(kind) && !(value = safeLink(value))) errors.value = "Enter the web address of the page.";
  if (value.length > 300) errors.value = "Use up to 300 letters.";
  const detail = { kind, label: text(form, "label"), value };
  if (detail.label.length > 40) errors.label = "Use up to 40 letters.";
  return { detail, errors };
}

/** Smaller than the 1 MB that XAMPP's MySQL takes at once. The screen shrinks pictures to fit. */
export const MAX_IMAGE = 700 * 1024;
/** The kind of picture, from its first bytes. A file's name can say anything. */
export function imageType(bytes: Uint8Array) {
  const start = String.fromCharCode(...bytes.slice(0, 12));
  return start.startsWith("\xff\xd8\xff") ? "image/jpeg" : start.startsWith("\x89PNG\r\n\x1a\n") ? "image/png" : /^RIFF[^]{4}WEBP/.test(start) ? "image/webp" : "";
}
