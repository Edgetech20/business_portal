import { readPhone, text, type Errors } from "../transport/contact.ts";
import { MAX_MESSAGE } from "./status.ts";

/** The event of a reminder, in both businesses. */
export const REMINDER = "pending";
/** Someone with a phone number typed into the template. */
export const OTHER = "other";

/** A message to send, to whom and when. `days` and `time` are for a reminder, and `phone` for another number. */
export type Template = { id: number; name: string; event: string; recipient: string; phone: string; days: number; time: string; message: string; active: boolean };

/** What one business can send. */
export type Rules = {
  /** What sends a message, in words. */
  events: Record<string, string>;
  recipients: Record<string, string>;
  /** The details that can be filled in, written as {booking}. */
  blanks: (event: string, recipient: string) => readonly string[];
  /** Why this person cannot get this message, or nothing. */
  refuse: (event: string, recipient: string) => string;
  /** What a reminder's days are counted from. */
  after: string;
  /** What has to be left to pay for a reminder to go. */
  left: string;
};

/** A message ready to send. `about` is what it is about, in words, and the ids say which records. */
export type Letter = { templateId: number; title: string; name: string; phone: string; text: string; about: string; tripId?: number | null; contactId?: number | null; billId?: number | null };
/** One a change sends. The same words are not sent twice about one record, unless `again`. */
export type Outgoing = Letter & { again?: boolean };

export type Status = "Waiting" | "Sending" | "Sent" | "Failed" | "Opened";
/** A message in the list of sent ones. `at` is an ISO time. */
export type SentMessage = Letter & { id: number; at: string; status: Status; problem: string };

/** When it goes, in words. */
export const whenOf = ({ event, days, time }: Pick<Template, "event" | "days" | "time">, { events, after, left }: Rules) =>
  event === REMINDER ? `${days} ${days === 1 ? "day" : "days"} after ${after} at ${time}, if ${left} is pending` : events[event];

const blanksIn = (message: string) => [...message.matchAll(/\{([^{}]*)\}/g)].map(([, blank]) => blank);

export function readTemplate(form: Record<string, string>, others: Template[], { events, recipients, blanks, refuse }: Rules) {
  const errors: Errors = {};
  const reminder = form.event === REMINDER;
  const template: Omit<Template, "id"> = {
    name: text(form, "name"),
    event: form.event ?? "",
    recipient: form.recipient ?? "",
    phone: form.recipient === OTHER ? readPhone(form, errors) : "",
    days: reminder ? Number(form.days?.trim() || NaN) : 0,
    time: reminder ? form.time ?? "" : "",
    message: (form.message ?? "").replace(/\r\n/g, "\n").trim(),
    active: form.active !== "no",
  };
  const { name, event, recipient, days, time, message } = template;
  if (!name) errors.name = "Enter a name.";
  else if (others.some((one) => one.name.toLowerCase() === name.toLowerCase())) errors.name = "Another message has this name.";
  if (!Object.hasOwn(events, event)) errors.event = "Choose when to send it.";
  if (!Object.hasOwn(recipients, recipient)) errors.recipient = "Choose who gets it.";
  else if (refuse(event, recipient)) errors.recipient = refuse(event, recipient);
  if (reminder && !(Number.isInteger(days) && days >= 0 && days <= 365)) errors.days = "Enter the days, from 0 to 365.";
  if (reminder && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = "Enter the time.";
  const wrong = !errors.event && !errors.recipient ? blanksIn(message).find((blank) => !blanks(event, recipient).includes(blank)) : undefined;
  if (!message) errors.message = "Write the message.";
  else if (message.length > MAX_MESSAGE) errors.message = `Write up to ${MAX_MESSAGE} letters.`;
  else if (wrong !== undefined) errors.message = `{${wrong}} cannot be used in this message. Choose from the details below.`;
  return { template, errors };
}

/** Fills in the blanks. In one pass, so a name with { } in it is not filled in again. */
export const fill = (message: string, values: Record<string, string>) => message.replace(/\{([^{}]*)\}/g, (all, blank) => (Object.hasOwn(values, blank) ? values[blank] || "–" : all));

/** Old records typed in late should not message anyone. */
const RECENT_DAYS = 3;
export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
export const isRecent = (date: string, now: string) => date >= addDays(now, -RECENT_DAYS);
/**
 * Whether a reminder counted from this date is due. `time` is HH:MM.
 * One that is more than a few days late is dropped, so turning a reminder on does not write to everyone with an old balance.
 */
export function isDue(from: string, template: Pick<Template, "days" | "time">, now: string, time: string) {
  const due = addDays(from, template.days);
  return isRecent(due, now) && (due < now || (due === now && time >= template.time));
}
