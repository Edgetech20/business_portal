import { cleanRich } from "../../lib/rich-text.ts";

/** One thing to fill in. Everything is kept as text. */
export type Field = { label: string; as: "line" | "long" | "rich" | "choice" | "picture" | "table"; start: string; max: number; options?: Record<string, string>; /** Only asked while another field has one of these values. */ when?: [field: string, ...values: string[]] };
const line = (label: string, start = "", max = 100): Field => ({ label, as: "line", start, max });
const long = (label: string, start = "", max = 600): Field => ({ label, as: "long", start, max });
const choice = (label: string, options: Record<string, string>, start = Object.keys(options)[0]): Field => ({ label, as: "choice", options, start, max: 20 });
const picture = (label: string): Field => ({ label, as: "picture", start: "", max: 9 });

const GOES = { plan: "Plan a load form", owners: "Lorry owners form", whatsapp: "WhatsApp", call: "Phone call", email: "Email", contact: "Contact details", link: "Another web page" };
const goes = (options: Record<string, string>) => ({ goes: choice("Goes to", options), link: { ...line("Web address", "", 300), when: ["goes", "link"] } as Field });

export const CARD_ICONS = {
  none: "No icon", truck: "Lorry", route: "Route", pin: "Place", warehouse: "Warehouse", factory: "Factory", boxes: "Boxes", weight: "Weight", rupee: "Money", handshake: "Handshake", shield: "Safety", clock: "Clock", phone: "Phone", headset: "Support", people: "People", star: "Star", tick: "Tick", report: "Chart", invoice: "Bill",
  1: "Number 1", 2: "Number 2", 3: "Number 3", 4: "Number 4", 5: "Number 5", 6: "Number 6",
};

/** Every kind of block, with what can be set on it. The form, the check and the website all follow this list. */
export const BLOCKS = {
  heading: { name: "Heading", icon: "heading", span: 12, fields: { text: line("Heading", "Your heading", 120), under: long("Text under it"), size: choice("Size", { small: "Small", normal: "Medium", large: "Large" }, "large") } },
  text: { name: "Text", icon: "text", span: 6, fields: { title: line("Heading", "", 120), html: { label: "Text", as: "rich", start: "<p>Write your text here.</p>", max: 8000 } as Field, size: choice("Text size", { normal: "Normal", large: "Large" }), button: line("Button, leave empty for none", "", 40), ...goes(GOES) } },
  picture: { name: "Picture", icon: "picture", span: 6, fields: { picture: picture("Picture"), alt: line("Describe it for people who cannot see it", "", 200), caption: line("Caption", "", 120), shape: choice("Shape", { wide: "Wide", square: "Square", tall: "Tall", whole: "As it is" }) } },
  card: { name: "Card", icon: "card", span: 4, fields: { icon: choice("Icon", CARD_ICONS, "truck"), picture: picture("Picture"), title: line("Heading", "Card heading", 80), text: long("Text", "Write a line or two here."), look: choice("Look", { white: "White box", soft: "Soft colour", plain: "No box", accent: "Top line" }) } },
  number: { name: "Number", icon: "hash", span: 3, fields: { value: line("Number", "00", 12), label: line("What it counts", "Write what this counts", 80) } },
  list: { name: "List", icon: "ticks", span: 6, fields: { title: line("Heading", "", 120), items: long("One point on each line", "First point\nSecond point\nThird point", 1500), look: choice("Marks", { ticks: "Ticks", dots: "Dots", numbers: "Numbers" }), columns: choice("Columns", { 1: "One", 2: "Two" }) } },
  quote: { name: "Customer words", icon: "quote", span: 4, fields: { text: long("What they said", "Write what your customer said."), name: line("Name", "Customer name", 60), role: line("Company or town", "Company, town", 80) } },
  table: { name: "Table", icon: "table", span: 12, fields: { title: line("Heading", "", 120), rows: { label: "Table", as: "table", start: '[["Heading","Heading"],["",""],["",""]]', max: 12000 } as Field } },
  button: { name: "Button", icon: "button", span: 3, fields: { label: line("Words on it", "Plan a load", 40), ...goes(GOES), look: choice("Look", { blue: "Blue", yellow: "Yellow", green: "WhatsApp green", outline: "Outline" }) } },
  video: { name: "YouTube video", icon: "video", span: 12, fields: { video: line("YouTube link", "", 200), caption: line("Caption", "", 120) } },
  space: { name: "Line or space", icon: "line", span: 12, fields: { look: choice("Show", { line: "A line", space: "Empty space" }), size: choice("Height", { small: "Small", normal: "Medium", large: "Large" }, "normal") } },
} satisfies Record<string, { name: string; icon: string; span: number; fields: Record<string, Field> }>;
export type BlockType = keyof typeof BLOCKS;
export const fieldsOf = (type: BlockType) => BLOCKS[type].fields as Record<string, Field>;

/** How a whole section looks. */
export const LOOK = {
  back: choice("Background", { white: "White", grey: "Light grey", blue: "Blue", navy: "Dark blue", yellow: "Yellow", picture: "Photo" }),
  picture: { ...picture("Background photo"), when: ["back", "picture"] } as Field,
  space: choice("Space above and below", { small: "Small", normal: "Medium", large: "Large" }, "normal"),
  width: choice("Width", { narrow: "Narrow", normal: "Normal", full: "Edge to edge" }, "normal"),
  rows: choice("Line up blocks in a row", { top: "Top", middle: "Middle", equal: "Same height" }),
  menu: choice("Link in the menu and footer", { no: "No", yes: "Yes" }),
};
export type Look = Record<keyof typeof LOOK, string>;

export const ALIGN = { left: "Left", center: "Centre", right: "Right" };
/** `span` is the width on a computer, out of 12. Phones put blocks below each other. */
export type Block = { key: string; type: BlockType; span: number; align: keyof typeof ALIGN; fields: Record<string, string> };
export type Design = { look: Look; blocks: Block[] };
export const [MIN_SPAN, MAX_SPAN, MAX_BLOCKS] = [2, 12, 40];

const [MAX_ROWS, MAX_COLUMNS] = [30, 6];
/** The cells of a table block. Always at least one, and as wide in every row. */
export function readTable(value: string): string[][] {
  let rows: unknown;
  try {
    rows = JSON.parse(value);
  } catch {}
  const found = (Array.isArray(rows) ? rows : []).filter(Array.isArray).slice(0, MAX_ROWS) as unknown[][];
  const width = Math.max(1, ...found.map((row) => Math.min(row.length, MAX_COLUMNS)));
  return (found.length ? found : [[""]]).map((row) => Array.from({ length: width }, (_, i) => String(row[i] ?? "").slice(0, 60)));
}

/** A web address that is safe to link to, or nothing. */
export function safeLink(value: string) {
  const typed = value.trim();
  if (!typed) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}
/** The video in a YouTube link, or nothing. */
export const videoOf = (link: string) => safeLink(link).match(/^https?:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1] ?? "";

type Loose = Record<string, unknown>;
const object = (value: unknown): Loose => (value && typeof value === "object" ? (value as Loose) : {});
function cleanFields(fields: Record<string, Field>, given: Loose) {
  return Object.fromEntries(Object.entries(fields).map(([name, { as, start, max, options }]) => {
    const value = typeof given[name] === "string" ? (given[name] as string).trim().slice(0, max) : as === "choice" ? start : "";
    if (as === "choice") return [name, Object.hasOwn(options!, value) ? value : start];
    if (as === "picture") return [name, /^[1-9]\d*$/.test(value) ? value : ""];
    return [name, as === "rich" ? cleanRich(value) : as === "table" ? JSON.stringify(readTable(value)) : value];
  }));
}

/** Makes a design safe to save and show, whatever was sent. */
export function cleanDesign(value: unknown): Design {
  const { look, blocks } = object(value);
  const keys = new Set<string>();
  return {
    look: cleanFields(LOOK, object(look)) as Look,
    blocks: (Array.isArray(blocks) ? blocks : []).map(object).filter(({ type }) => typeof type === "string" && Object.hasOwn(BLOCKS, type)).slice(0, MAX_BLOCKS).map((block, i) => {
      const type = block.type as BlockType;
      const key = typeof block.key === "string" && /^\w{1,12}$/.test(block.key) && !keys.has(block.key) ? block.key : `b${i}x${keys.size}`;
      keys.add(key);
      const span = Math.round(Number(block.span));
      return { key, type, span: span >= MIN_SPAN && span <= MAX_SPAN ? span : BLOCKS[type].span, align: typeof block.align === "string" && Object.hasOwn(ALIGN, block.align) ? (block.align as Block["align"]) : "left", fields: cleanFields(fieldsOf(type), object(block.fields)) };
    }),
  };
}

/** What cannot be saved, as "block.field": message. */
export function problemsIn({ blocks }: Design) {
  const errors: Record<string, string> = {};
  for (const { key, type, fields } of blocks) {
    if (fields.goes === "link" && (type === "button" || fields.button) && !safeLink(fields.link)) errors[`${key}.link`] = "Enter a web address, such as www.example.com.";
    if (type === "video" && fields.video && !videoOf(fields.video)) errors[`${key}.video`] = "Enter a link to a YouTube video.";
  }
  return errors;
}

/** The pictures a design uses. */
export const picturesIn = ({ look, blocks }: Design) => [look.picture, ...blocks.map(({ fields }) => fields.picture)].filter(Boolean).map(Number);
/** The words of a design, for the system log. */
export const wordsIn = ({ blocks }: Design) => blocks.map(({ type, fields }) => `${BLOCKS[type].name}: ${Object.entries(fieldsOf(type)).filter(([name, { as }]) => (as === "line" || as === "long" || as === "rich") && fields[name]).map(([name]) => fields[name]).join(", ")}`).join("; ");

export const newKey = () => Math.random().toString(36).slice(2, 10);
export const newBlock = (type: BlockType, span: number = BLOCKS[type].span, fields: Record<string, string> = {}, align: Block["align"] = "left"): Block => ({ key: newKey(), type, span, align, fields: { ...Object.fromEntries(Object.entries(fieldsOf(type)).map(([name, { start }]) => [name, start])), ...fields } });
const design = (look: Partial<Look>, blocks: Block[]): Design => ({ look: { ...(Object.fromEntries(Object.entries(LOOK).map(([name, { start }]) => [name, start])) as Look), ...look }, blocks });
const head = (text: string, under = "", align: Block["align"] = "left") => newBlock("heading", 12, { text, under }, align);

/** Ready-made sections to start from. Names and numbers of customers are left for the owner to fill in. */
export const PRESETS: { name: string; make: () => Design }[] = [
  { name: "Text and picture", make: () => design({ rows: "middle" }, [newBlock("text", 6, { title: "About us", html: "<p>Write who you are, where you work from and what you do for your customers.</p>", button: "Contact us", goes: "contact" }), newBlock("picture")]) },
  { name: "Services", make: () => design({ back: "grey", rows: "equal" }, [head("What we do", "Write one line about your services."), newBlock("card", 4, { icon: "truck", title: "Full lorry", text: "One lorry for your load, from your gate to the drop." }), newBlock("card", 4, { icon: "boxes", title: "Shared lorry", text: "A small load shares the lorry, with its own pickup and drop." }), newBlock("card", 4, { icon: "route", title: "Long routes", text: "Write which towns and states you book lorries for." })]) },
  { name: "How it works", make: () => design({ rows: "equal" }, [head("How a booking works", "", "center"), ...[["Tell us the load", "Pickup, drop, goods and weight."], ["We find the lorry", "The right size, from a transporter."], ["It is loaded", "At your gate, on the day you choose."], ["It is delivered", "Unloaded where you said."]].map(([title, text], i) => newBlock("card", 3, { icon: String(i + 1), title, text, look: "plain" }))]) },
  { name: "Numbers", make: () => design({ back: "navy", space: "small" }, Array.from({ length: 4 }, () => newBlock("number", 3, {}, "center"))) },
  { name: "Photo gallery", make: () => design({}, [head("Our work"), ...Array.from({ length: 6 }, () => newBlock("picture", 4))]) },
  { name: "Customer words", make: () => design({ back: "grey", rows: "equal" }, [head("What customers say", "", "center"), ...Array.from({ length: 3 }, () => newBlock("quote", 4))]) },
  { name: "Points and picture", make: () => design({ rows: "middle" }, [newBlock("picture"), newBlock("list", 6, { title: "Why book with us" })]) },
  { name: "Call to action", make: () => design({ back: "blue", space: "small", rows: "middle" }, [newBlock("heading", 8, { text: "Have a load to send?", under: "Tell us the pickup, the drop and the weight.", size: "normal" }), newBlock("button", 4, { look: "yellow" }, "right")]) },
  { name: "Photo banner", make: () => design({ back: "picture", space: "large", width: "narrow" }, [head("Write a strong line here", "The photo behind it is chosen under Style.", "center"), newBlock("button", 12, { label: "Contact us", goes: "contact", look: "yellow" }, "center")]) },
  { name: "Table", make: () => design({}, [head("Lorry sizes"), newBlock("table", 12, { rows: '[["Lorry","Carries about"],["6 tyres","10 tonnes"],["10 tyres","19 tonnes"],["12 tyres","25 tonnes"]]' })]) },
  { name: "Video", make: () => design({ back: "grey", width: "narrow" }, [head("See us at work", "", "center"), newBlock("video")]) },
  { name: "Blank canvas", make: () => design({}, []) },
];
