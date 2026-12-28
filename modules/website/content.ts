import { cleanRich } from "../../lib/rich-text.ts";
import { readPhone, text, type Errors } from "../transport/contact.ts";

type Text = { label: string; value: string; max: number; /** A box of several lines. */ long?: true; /** Left off the page when empty. */ optional?: true };
const line = (label: string, value: string, max = 60): Text => ({ label, value, max });
const words = (label: string, value: string, max = 300): Text => ({ label, value, max, long: true });

/** Every text on the website, by the tab it is edited in, with the wording used until it is changed. */
export const TEXTS = {
  contact: {
    phone: { ...line("Phone and WhatsApp number", "7797548849", 16) },
    email: { ...line("Email", "", 120), optional: true as const },
    address: line("Address", "Burdwan, West Bengal", 200),
  },
  top: {
    homeTitle: line("Main heading", "Tell us the load. We bring the lorry.", 80),
    homeButton: line("Button", "Plan this load", 30),
    homeText: words("Text under the heading", "Joy Guru Transport in Burdwan finds and books the right lorry for your goods and your route."),
    startName: line("Stop 1, name", "Yard", 20),
    scrollHint: line("Scroll hint", "Scroll to drive", 30),
    loadingName: line("Stop 2, name", "Loading", 20),
    loadingTitle: line("Stop 2, heading", "It comes to your gate", 80),
    loadingText: words("Stop 2, text", "We book a lorry of the right size from a transporter and send it to your pickup point."),
    roadName: line("Stop 3, name", "On the road", 20),
    roadTitle: line("Stop 3, heading", "Day or night, it keeps moving", 80),
    roadText: words("Stop 3, text", "A small load can share the lorry with others. Each one keeps its own pickup and its own drop."),
    deliveredName: line("Stop 4, name", "Delivered", 20),
    deliveredTitle: line("Stop 4, heading", "Unloaded where you said", 80),
    deliveredText: words("Stop 4, text", "You pay the freight straight to the transporter. Our brokerage comes from them, not from you."),
  },
  plan: {
    planTitle: line("Heading", "Plan your load", 80),
    planButton: line("Send button", "Send on WhatsApp", 40),
    planText: words("Text", "Fill it in and send it to us on WhatsApp. We find the lorry and reply."),
    fromTown: line("Pickup town shown first", "Burdwan"),
    toTown: line("Drop town shown first", "Patna"),
    materialHint: line("Example materials", "Rice, steel, tiles, machinery"),
    loadGreeting: line("First line of the WhatsApp message", "Hello Joy Guru Transport, I need a lorry.", 120),
    tonnes6: line("6-tyre lorry carries, in tonnes", "10", 3),
    tonnes10: line("10-tyre lorry carries, in tonnes", "19", 3),
    tonnes12: line("12-tyre lorry carries, in tonnes", "25", 3),
    tonnes14: line("14-tyre lorry carries, in tonnes", "30", 3),
    tonnes16: line("16-tyre lorry carries, in tonnes", "35", 3),
    tonnes18: line("18-tyre lorry carries, in tonnes", "40", 3),
  },
  owners: {
    ownersTitle: line("Heading", "Own a lorry? Carry our loads.", 80),
    ownersButton: line("Send button", "Send my lorry on WhatsApp", 40),
    ownersText: words("Text", "Brokerage is one fixed amount for the trip, set by the size of the lorry. The freight comes to you straight from the company."),
    hornButton: line("Horn button", "Sound the horn", 30),
    lorryGreeting: line("First line of the WhatsApp message", "Hello Joy Guru Transport, I have a lorry for loads.", 120),
  },
  names: {
    menuOwners: line("Menu, lorry owners", "Lorry owners", 20),
    menuQuestions: line("Menu, questions", "Questions", 20),
    menuPlan: line("Menu, button", "Plan a load", 20),
    questionsTitle: line("Heading over the questions", "Plain answers before you book", 80),
    googleTitle: line("Title in Google and the browser tab", "Joy Guru Transport, Burdwan: lorry booking for your load", 100),
    googleText: words("Description in Google", "Tell us the pickup, the drop, the goods and the weight. Joy Guru Transport in Burdwan, West Bengal, books the right lorry for it."),
  },
};
type Groups = typeof TEXTS;
export type Group = keyof Groups;
type KeysOf<One> = One extends unknown ? keyof One : never;
export type Texts = Record<KeysOf<Groups[Group]>, string>;

export type Question = { id: number; question: string; answer: string };
/** `text` is formatted, see cleanRich. `image` changes with each new picture, and is empty when there is none. */
export type Section = { id: number; title: string; text: string; image: string; alt: string };
export type Site = { texts: Texts; questions: Question[]; sections: Section[] };

/** Shown when nothing was changed, or the portal cannot be reached. */
export const ORIGINAL: Site = {
  texts: Object.fromEntries(Object.values(TEXTS).flatMap((group) => Object.entries(group).map(([key, { value }]) => [key, value]))) as Texts,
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
  for (const [name, { max, optional }] of Object.entries(group) as [keyof Texts, Text][]) {
    texts[name] = name === "phone" ? readPhone(form, errors) : text(form, name);
    if (!texts[name] && !optional) errors[name] ??= "This cannot be empty.";
    if (texts[name]!.length > max) errors[name] = `Use up to ${max} letters.`;
  }
  if (texts.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texts.email)) errors.email = "Enter a valid email address.";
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

export function readSection(form: Form) {
  const errors: Errors = {};
  const section = { title: text(form, "title"), text: cleanRich(text(form, "text")), alt: text(form, "alt") };
  if (!section.title) errors.title = "Enter the heading.";
  if (!section.text) errors.text = "Enter the text.";
  if (section.title.length > 100) errors.title = "Use up to 100 letters.";
  if (section.alt.length > 200) errors.alt = "Use up to 200 letters.";
  return { section, errors };
}

/** Smaller than the 1 MB that XAMPP's MySQL takes at once. The screen shrinks pictures to fit. */
export const MAX_IMAGE = 700 * 1024;
/** The kind of picture, from its first bytes. A file's name can say anything. */
export function imageType(bytes: Uint8Array) {
  const start = String.fromCharCode(...bytes.slice(0, 12));
  return start.startsWith("\xff\xd8\xff") ? "image/jpeg" : start.startsWith("\x89PNG\r\n\x1a\n") ? "image/png" : /^RIFF[^]{4}WEBP/.test(start) ? "image/webp" : "";
}
