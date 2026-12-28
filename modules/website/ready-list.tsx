import { MiniLorry } from "@/components/brand/mini-lorry";
import { Icon } from "@/components/ui/icon";
import type { Contact, Site } from "./content";
import { CONTACTS } from "./content";
import { picturesIn } from "./design";

export type Step = { name: string; done: boolean; /** What it opens: a contact detail of this kind, or the sections. */ opens: Contact["kind"] | "sections" };

/** What a finished website has, and whether it is there. */
export function stepsOf({ contacts, sections }: Site): Step[] {
  const has = (kind: Contact["kind"]) => contacts.some((one) => one.kind === kind);
  const live = sections.filter(({ active }) => active);
  return [
    { name: "Phone number", done: has("phone"), opens: "phone" },
    { name: "Email", done: has("email"), opens: "email" },
    { name: "Address with PIN code", done: contacts.some(({ kind, value }) => kind === "address" && /\b\d{3} ?\d{3}\b/.test(value)), opens: "address" },
    { name: "Working hours", done: has("hours"), opens: "hours" },
    { name: "Google Maps link", done: has("map"), opens: "map" },
    { name: "Social media page", done: contacts.some(({ kind }) => CONTACTS[kind].column === "social"), opens: "facebook" },
    { name: "A section of your own", done: live.length > 0, opens: "sections" },
    { name: "Photos of your work", done: live.some(({ design }) => picturesIn(design).length > 0), opens: "sections" },
  ];
}

/** The lorry gets closer to the end with each thing that is filled in. */
export function ReadyList({ site, onOpen }: { site: Site; onOpen: (opens: Step["opens"]) => void }) {
  const steps = stepsOf(site);
  const done = steps.filter((step) => step.done).length;
  const left = steps.filter((step) => !step.done);
  return (
    <section aria-label="Website progress" className="mt-auto rounded-media bg-sidebar p-3.5 text-white max-xl:hidden">
      <div className="flex items-baseline justify-between text-cell font-semibold"><h2 className="text-white">{left.length ? "Complete your website" : "Website complete"}</h2><span className="text-[#ffc93c] tabular-nums">{done}/{steps.length}</span></div>
      <div className="relative mt-3 mr-10 h-5" aria-hidden="true"><MiniLorry className="absolute bottom-0 w-10 transition-[left] duration-1000 ease-out motion-reduce:transition-none" style={{ left: `${(done / steps.length) * 100}%` }} /></div>
      <div className="h-1 rounded-full bg-white/20"><div className="h-full rounded-full bg-[#ffc93c] transition-[width] duration-1000 ease-out motion-reduce:transition-none" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      {left.length > 0 && (
        <ul className="mt-2.5 -mx-1.5">
          {left.slice(0, 3).map(({ name, opens }) => <li key={name}><button type="button" onClick={() => onOpen(opens)} className="flex min-h-8 w-full items-center gap-2 rounded-control px-1.5 text-left text-cell text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white"><Icon name="plus" className="size-3.5 text-[#ffc93c]" />{name}</button></li>)}
        </ul>
      )}
    </section>
  );
}
