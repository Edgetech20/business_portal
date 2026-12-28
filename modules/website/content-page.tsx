"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Truck } from "@/components/brand/truck";
import { Button, secondaryClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { RailButton } from "@/components/ui/rail-button";
import { useToast } from "@/components/ui/toast";
import { useRecords } from "@/lib/records";
import { CONTACTS, contactText, isOn, readTexts, TEXTS, type Contact, type Group, type Question, type Site, type Texts } from "./content";
import { Box, Heading, ROW_BUTTON, Switch, Toggle } from "./controls";
import { readLoad, readLorry } from "./enquiry";
import { ReadyList, type Step } from "./ready-list";
import { changeBlock, draftOf, drawn, moveBlock, PresetDialog, SectionEditor, type Draft } from "./section-editor";
import type { FromPreview, Shown } from "./site-preview";

type Part = Exclude<Group, "shown"> | "sections" | "questions";
/** In the order of the page. `at` is where the part is on the website. */
const PARTS: Record<Part, { name: string; icon: IconName; at: string; /** Its own colour, so a part is found at a glance. */ tone: string }> = {
  top: { name: "Top of the page", icon: "truck", at: "#top", tone: "#2865ae" },
  plan: { name: "Plan a load", icon: "route", at: "#plan", tone: "#1b7044" },
  owners: { name: "Lorry owners", icon: "driver", at: "#owners", tone: "#b4530a" },
  sections: { name: "Extra sections", icon: "columns", at: "#owners", tone: "#6d43b8" },
  questions: { name: "Questions", icon: "message", at: "#answers", tone: "#0e7384" },
  contact: { name: "Contact and footer", icon: "pin", at: "footer", tone: "#b52f5a" },
  names: { name: "Menu and Google", icon: "globe", at: "#top", tone: "#475467" },
};
/** Parts that can be taken off the website. */
const SWITCHES: Partial<Record<Part, "showPlan" | "showOwners" | "showQuestions">> = { plan: "showPlan", owners: "showOwners", questions: "showQuestions" };
const STOPS: Record<string, number> = { home: 0, scroll: 0, start: 0, loading: 1, road: 2, delivered: 3 };
type Key = keyof Texts;
type Errors = Record<string, string>;
const GROUPS = Object.keys(TEXTS) as Group[];
const keysOf = (group: Group) => Object.keys(TEXTS[group]) as Key[];
const groupOf = (key: string) => GROUPS.find((group) => key in TEXTS[group])!;

/** What is being edited from a list. Its id is 0 until it is saved. */
type Item = { list: "questions"; row: Question; changed: boolean } | { list: "contacts"; row: Contact; changed: boolean } | ({ list: "sections"; changed: boolean } & Draft);
type List = Item["list"];
type Small = Exclude<Item, { list: "sections" }>;
const ONE: Record<List, string> = { questions: "question", contacts: "contact detail", sections: "section" };
/** The words of a contact detail on the website. */
const wordsOf = (row: Contact) => (row.kind === "map" ? "See us on the map" : contactText({ ...row, value: row.value || CONTACTS[row.kind].example }));
const put = <Row extends { id: number }>(rows: Row[], row: Row) => (row.id ? rows.map((one) => (one.id === row.id ? row : one)) : [...rows, row]);

/** Where the owner changes the public website: the parts, their settings, and the website as it will look. */
export function ContentPage({ view }: { view: string }) {
  const { records, failed, load, send } = useRecords<Site>("/api/website");
  const [toast, notify] = useToast();
  const [part, setPart] = useState<Part>(Object.hasOwn(PARTS, view) ? (view as Part) : "top");
  const [edits, setEdits] = useState<Partial<Texts>>({});
  const [actives, setActives] = useState<Record<number, boolean>>({}); // sections turned on or off, by id
  const [item, setItem] = useState<Item | null>(null);
  const [block, setBlock] = useState(""); // the chosen block of the section
  const [designs, setDesigns] = useState(false);
  const [focus, setFocus] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const [trips, setTrips] = useState(0); // each save sends a lorry
  const [asking, setAsking] = useState<{ title: string; message: string; label: string; run: () => void | Promise<void> } | null>(null);
  const [pane, setPane] = useState<"edit" | "preview">("edit"); // on small screens only one fits

  const texts = useMemo(() => records && { ...records.texts, ...edits }, [records, edits]);
  const changed = records ? (Object.keys(edits) as Key[]).filter((key) => edits[key] !== records.texts[key]) : [];
  const turned = records?.sections.filter(({ id, active }) => actives[id] !== undefined && actives[id] !== active) ?? [];
  const dirty = changed.length > 0 || turned.length > 0 || Boolean(item?.changed);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (dirty && !document.querySelector("dialog[open]")) document.querySelector<HTMLFormElement>("#website-form")?.requestSubmit();
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [dirty]);

  // Asks before the page is left with changes on it
  const leaving = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const stay = (event: BeforeUnloadEvent) => void (leaving.current || event.preventDefault());
    const link = (event: MouseEvent) => {
      const to = (event.target as Element).closest?.<HTMLAnchorElement>("a[href]");
      if (!to || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      setAsking({ ...UNSAVED, run: () => { leaving.current = true; location.assign(to.href); } });
    };
    addEventListener("beforeunload", stay);
    document.addEventListener("click", link, true);
    return () => {
      removeEventListener("beforeunload", stay);
      document.removeEventListener("click", link, true);
    };
  }, [dirty]);

  /** Runs this at once, or after asking when a question or section has changes. */
  const leaveItem = (run: () => void) => {
    const go = () => { setItem(null); setBlock(""); setErrors({}); setProblem(""); run(); };
    if (item?.changed) setAsking({ ...UNSAVED, run: go });
    else go();
  };
  const choose = (next: Part, then?: () => void) => leaveItem(() => {
    setPart(next);
    setFocus("");
    history.replaceState(null, "", `?view=${next}`);
    then?.();
  });
  const editItem = (next: Item, key = "") => { setItem(next); setBlock(key); setErrors({}); setProblem(""); };
  const editText = (key: Key) => {
    choose(groupOf(key) as Part, () => setTimeout(() => document.getElementById(`text-${key}`)?.focus()));
    setPane("edit");
  };

  const design = item?.list === "sections" ? item.row.design : null;
  const draw = (next: typeof design) => setItem((now) => (now?.list === "sections" && next ? { ...now, ...drawn(now, next), changed: true } : now));

  /** Finds what was clicked on the website, or moves a block there. */
  // ponytail: texts are found by their words, so of two with the same words the first is chosen
  function pick(from: FromPreview) {
    if (!records || !texts || "ready" in from) return;
    if ("move" in from) return void (design && draw(moveBlock(design, from.move, from.to)));
    if ("resize" in from) return void (design && draw(changeBlock(design, from.resize, { span: from.span })));
    const open = (part: Part, next: Item, key?: string) => choose(part, () => { editItem(next, key); setPane("edit"); });
    if (from.section !== undefined) {
      if (item?.list === "sections" && item.row.id === from.section) return void (setBlock(from.block ?? ""), setPane("edit"));
      const row = records.sections.find(({ id }) => id === from.section);
      return row && open("sections", { list: "sections", ...draftOf(row), changed: false }, from.block);
    }
    const contact = records.contacts.find(({ id }) => id === from.contact);
    if (contact) return open("contact", { list: "contacts", row: contact, changed: false });
    for (const words of from.clicked.filter(Boolean)) {
      const key = (Object.keys(texts) as Key[]).filter((one) => !(one in TEXTS.shown)).find((one) => texts[one] === words);
      if (key) return editText(key);
      const question = records.questions.find((one) => one.question === words || one.answer === words);
      if (question) return open("questions", { list: "questions", row: question, changed: false });
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setProblem("");
    try {
      if (item?.changed) {
        const { id, ...row } = item.row;
        const reply = await (id ? send("PUT", `/${item.list}/${id}`, row) : send("POST", `/${item.list}`, row));
        setErrors(reply.errors);
        const [wrong] = Object.keys(reply.errors);
        if (wrong) return setBlock(wrong.includes(".") ? wrong.split(".")[0] : "");
        // A section stays open, so its design can go on
        setItem(item.list === "sections" ? { ...item, row: { ...item.row, id: id || reply.id }, changed: false } : null);
      }
      for (const { id } of turned) await send("PUT", `/sections/${id}/active`, { active: actives[id] ? "yes" : "no" });
      setActives({});
      for (const group of GROUPS.filter((one) => changed.some((key) => key in TEXTS[one]))) {
        const reply = await send("PUT", "/texts", { ...texts, group });
        setErrors(reply.errors);
        const [wrong] = Object.keys(reply.errors);
        if (wrong) {
          setItem(null);
          setPart(group as Part);
          setTimeout(() => document.getElementById(`text-${wrong}`)?.focus());
          return;
        }
        setEdits((now) => Object.fromEntries(Object.entries(now).filter(([key]) => !(key in TEXTS[group]))));
      }
      notify("Changes are on the website");
      setTrips((count) => count + 1);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const shown = useMemo<Shown | null>(() => {
    if (!records || !texts) return null;
    // Sizes that are half typed would draw a broken lorry
    const sizes = Object.keys(readTexts({ ...texts, group: "plan" }).errors).some((key) => key.startsWith("tonnes")) ? Object.fromEntries(Object.entries(records.texts).filter(([key]) => key.startsWith("tonnes"))) : {};
    const site: Site = { texts: { ...texts, ...sizes }, contacts: records.contacts, questions: records.questions, sections: records.sections.map((one) => ({ ...one, active: actives[one.id] ?? one.active })) };
    const at: Shown["at"] = { id: `${part} ${focus}`, part: PARTS[part].at };
    if (item?.list === "questions") {
      const row = { ...item.row, question: item.row.question || "Your question", answer: item.row.answer || "Your answer" };
      site.questions = put(site.questions, row);
      Object.assign(at, { id: `question ${row.id}`, text: row.question });
    } else if (item?.list === "contacts") {
      const row = { ...item.row, value: item.row.value || CONTACTS[item.row.kind].example };
      site.contacts = put(site.contacts, row);
      Object.assign(at, { id: `contact ${row.id} ${row.kind}`, text: wordsOf(row), last: true });
    } else if (item) {
      const { row } = item;
      site.sections = put(site.sections, { ...row, active: true });
      Object.assign(at, { id: `section ${row.id} ${block}`, part: `[data-section="${row.id}"]`, section: row.id, block });
    } else if (focus) {
      at.text = texts[focus as Key];
      at.last = part === "contact";
      if (part === "top") at.stop = STOPS[focus.match(/^[a-z]+/)![0]];
    } else if (part === "sections" && records.sections.length) at.part = `#section-${records.sections[0].id}`;
    return { site, at };
  }, [records, texts, part, focus, item, block, actives]);

  if (!records || !texts) return <main className="p-4 lg:p-7.5">{failed ? <LoadFailed stale={false} onRetry={load} /> : <Loading />}</main>;

  const start = (name: List, id: number, copy = false) => {
    if (name === "sections") {
      const row = records.sections.find((one) => one.id === id)!;
      return editItem({ list: name, ...draftOf(copy ? { ...row, id: 0, title: `${row.title} copy`.slice(0, 60) } : row), changed: copy });
    }
    editItem({ list: name, row: (records[name] as { id: number }[]).find((one) => one.id === id)!, changed: false } as Item);
  };
  const list = (name: List, rows: Row[]) => (
    <ItemList
      list={name}
      rows={rows}
      onToggle={(id, on) => setActives((now) => ({ ...now, [id]: on }))}
      onAdd={() => (name === "sections" ? setDesigns(true) : editItem(name === "contacts" ? { list: name, row: { id: 0, kind: "phone", label: "", value: "" }, changed: false } : { list: name, row: { id: 0, question: "", answer: "" }, changed: false }))}
      onEdit={(id) => start(name, id)}
      onCopy={name === "sections" ? (id) => start(name, id, true) : undefined}
      onMove={(id, to) => void send("POST", `/${name}/${id}/move`, { to }).catch((error: Error) => notify(error.message))}
      onDelete={(id, title) => setAsking({ title: `Delete this ${ONE[name]}?`, message: `“${title}” will be taken off the website. This cannot be undone.`, label: "Delete", run: async () => { await send("DELETE", `/${name}/${id}`); notify("Deleted"); } })}
    />
  );

  const openStep = (opens: Step["opens"]) => {
    setPane("edit");
    if (opens === "sections") return choose("sections", () => records.sections.length || setDesigns(true));
    const row = records.contacts.find(({ kind }) => kind === opens);
    choose("contact", () => editItem({ list: "contacts", row: row ?? { id: 0, kind: opens, label: "", value: "" }, changed: false }));
  };
  const count = (rows: unknown[], one: string) => `${rows.length} ${one}${rows.length === 1 ? "" : "s"}`;
  const notes: Partial<Record<Part, string>> = { sections: count(records.sections, "section"), questions: count(records.questions, "question"), contact: count(records.contacts, "detail") };

  const status = saving ? "Saving" : dirty ? "Unsaved changes" : "All changes saved";
  return (
    <main className="mt-1.5 flex min-h-0 flex-1 flex-col border-t border-line bg-canvas">
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2 lg:px-7.5">
        <h1 className="text-section text-ink">Website editor</h1>
        <p role="status" className="flex items-center gap-1.5 text-helper text-ink-meta"><span className={`size-2 rounded-full ${dirty ? "bg-[#f2a33a]" : "bg-ok"}`} aria-hidden="true" /><span className="max-sm:sr-only">{status}</span></p>
        {/* The portal is on admin.domain.com and the website on domain.com. In the office both are on one address */}
        <button type="button" onClick={() => open(`${location.protocol}//${location.host.replace(/^admin\./, "")}/`, "_blank", "noopener")} className={`${secondaryClass} ml-auto`}><Icon name="globe" className="size-4" /><span className="max-sm:sr-only">Open website</span></button>
        <Button form="website-form" type="submit" className="disabled:bg-band! disabled:text-ink-meta!" title="Ctrl + S" disabled={!dirty} loading={saving} loadingLabel="Saving">Save changes</Button>
        <Switch label="Show" value={pane} options={{ edit: "Edit", preview: "Preview" }} onValue={setPane} className="w-full lg:hidden" />
      </div>
      {failed && <div className="p-4 pb-0"><LoadFailed stale onRetry={load} /></div>}
      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        <nav aria-label="Parts of the website" className={`flex shrink-0 gap-1 overflow-x-auto border-line bg-thead p-2 [scrollbar-width:none] max-lg:border-b lg:flex-col lg:overflow-y-auto lg:border-r xl:w-60 xl:p-3 ${pane === "preview" ? "max-lg:hidden" : ""}`}>
          <PartButtons part={part} texts={texts} notes={notes} changed={changed} turned={turned.length > 0} onChoose={choose} />
          <ReadyList site={records} onOpen={openStep} />
        </nav>
        <form id="website-form" onSubmit={save} noValidate autoComplete="off" className={`flex min-h-0 flex-col border-line max-lg:flex-1 lg:w-[23rem] lg:shrink-0 lg:border-r 2xl:w-[26rem] ${pane === "preview" ? "max-lg:hidden" : ""}`}>
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
            {!item && (
              <div style={{ "--tone": PARTS[part].tone } as React.CSSProperties} className="flex min-h-17 items-center gap-3 border-b border-line bg-(--tone)/8 px-5 py-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-(--tone) text-white"><Icon name={PARTS[part].icon} className="size-5" /></span>
                <h2 id="part-name" className="mr-auto text-section text-ink">{PARTS[part].name}</h2>
                {SWITCHES[part] && <><span className="text-helper text-ink-list" aria-hidden="true">{isOn(texts[SWITCHES[part]]) ? "On the website" : "Turned off"}</span><Toggle label={`Show ${PARTS[part].name} on the website`} on={isOn(texts[SWITCHES[part]])} onToggle={(on) => setEdits((now) => ({ ...now, [SWITCHES[part]!]: on ? "yes" : "no" }))} /></>}
              </div>
            )}
            {item?.list === "sections" ? (
              <SectionEditor draft={item} block={block} errors={errors} send={send} onBlock={setBlock} onDraft={(next, key) => { setItem({ list: "sections", ...next, changed: true }); if (key) setErrors((now) => ({ ...now, [key]: "" })); }} onBack={() => leaveItem(() => {})} />
            ) : item ? (
              <ItemForm key={`${item.list} ${item.row.id}`} item={item} errors={errors} onItem={(next, key) => { setItem(next); setErrors((now) => ({ ...now, [key]: "" })); }} onBack={() => leaveItem(() => {})} />
            ) : (
              <>
                {part === "questions" && list("questions", records.questions.map(({ id, question }) => ({ id, name: question })))}
                {part === "contact" && list("contacts", records.contacts.map((row) => ({ id: row.id, name: contactText(row), note: [CONTACTS[row.kind].name, row.label].filter(Boolean).join(", "), icon: CONTACTS[row.kind].icon as IconName })))}
                {part === "sections" && list("sections", records.sections.map(({ id, title, active }) => ({ id, name: title, active: actives[id] ?? active })))}
                {part !== "questions" && part !== "sections" && <TextFields key={part} group={part} texts={texts} errors={errors} onFocus={setFocus} onText={(key, value) => { setEdits((now) => ({ ...now, [key]: value })); setErrors((now) => ({ ...now, [key]: "" })); }} />}
              </>
            )}
          </div>
          {(problem || dirty) && (
            <div className="flex items-center gap-3 border-t border-line bg-thead px-5 py-3">
              <p role="alert" className="mr-auto text-cell text-danger">{problem}</p>
              {dirty && <button type="button" onClick={() => setAsking({ ...UNSAVED, run: () => { setEdits({}); setActives({}); setItem(null); setErrors({}); setProblem(""); } })} className={secondaryClass}>Discard changes</button>}
            </div>
          )}
        </form>
        <Preview shown={shown!} trips={trips} onPick={pick} className={pane === "edit" ? "max-lg:hidden" : ""} />
      </div>
      {designs && <PresetDialog onClose={() => setDesigns(false)} onChoose={(title, chosen) => editItem({ list: "sections", ...draftOf({ id: 0, title, design: chosen, active: true }), changed: true })} />}
      {asking && <ConfirmDialog title={asking.title} message={asking.message} confirm={{ label: asking.label, danger: true, run: asking.run }} onClose={() => setAsking(null)} />}
      {toast}
    </main>
  );
}

const UNSAVED = { title: "Discard your changes?", message: "What you changed is not saved yet and will be lost.", label: "Discard" };

function PartButtons({ part, texts, notes, changed, turned, onChoose }: { part: Part; texts: Texts; /** How much is in a part. */ notes: Partial<Record<Part, string>>; changed: Key[]; turned: boolean; onChoose: (part: Part) => void }) {
  return (Object.keys(PARTS) as Part[]).map((key) => {
    const { name, icon, tone } = PARTS[key];
    const off = SWITCHES[key] && !isOn(texts[SWITCHES[key]]);
    const note = off ? "Turned off" : notes[key];
    const unsaved = changed.some((one) => one === SWITCHES[key] || (key in TEXTS && one in TEXTS[key as Group])) || (key === "sections" && turned);
    return (
      <RailButton key={key} name={name} icon={icon} tone={tone} note={note} current={key === part} faded={off} onClick={() => onChoose(key)} mark={unsaved && <span className="ml-auto size-2 shrink-0 rounded-full bg-[#f2a33a] lg:max-xl:absolute lg:max-xl:top-1 lg:max-xl:right-1"><span className="sr-only">Unsaved changes</span></span>} />
    );
  });
}

/** The texts of one part, under the headings they belong to. */
function TextFields({ group, texts, errors, onText, onFocus }: { group: Exclude<Group, "shown">; texts: Texts; errors: Errors; onText: (key: Key, value: string) => void; onFocus: (key: string) => void }) {
  const fields = TEXTS[group] as Partial<Record<Key, { label: string; max: number; long?: true; under?: string }>>;
  const headings = [...new Set(keysOf(group).map((key) => fields[key]!.under ?? ""))];
  return headings.map((heading) => (
    <section key={heading} className="border-b border-line px-5 py-5 last:border-b-0">
      {heading && <div className="mb-4"><Heading>{heading}</Heading></div>}
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        {keysOf(group).filter((key) => (fields[key]!.under ?? "") === heading).map((key) => {
          const { label, max, long } = fields[key]!;
          return <div key={key} className={max <= 3 ? "" : "col-span-2"}><Box id={`text-${key}`} label={label} value={texts[key]} max={max} long={long} error={errors[key]} onValue={(value) => onText(key, value)} onFocus={() => onFocus(key)} /></div>;
        })}
      </div>
      {heading === "Google" && (
        <div className="mt-4 rounded-control border border-line p-3.5" aria-label="How it can look in Google">
          <p className="text-helper text-ink-meta">Joy Guru Transport</p>
          <p className="mt-0.5 line-clamp-1 text-[1.0625rem] text-[#1a0dab]">{texts.googleTitle}</p>
          <p className="mt-0.5 line-clamp-2 text-cell text-ink-list">{texts.googleText}</p>
        </div>
      )}
      {heading === "WhatsApp message" && (
        <div className="mt-4 rounded-control bg-[#efe7dd] p-3.5" aria-label="The message you receive">
          <p className="ml-auto max-w-[90%] rounded-control bg-[#d9fdd3] px-3 py-2 text-cell break-words whitespace-pre-line text-ink shadow-card">{group === "plan" ? readLoad({ from: texts.fromTown, to: texts.toTown, material: "Rice", tonnes: "10" }, texts).message : readLorry({ number: "WB41A1234", tyres: "12", town: "Asansol" }, texts).message}</p>
        </div>
      )}
    </section>
  ));
}

type Row = { id: number; name: string; note?: string; icon?: IconName; active?: boolean };
const EMPTY: Record<List, string> = { questions: "Without questions, this part is left off the website.", contacts: "Add a phone number, an email or the office address.", sections: "Add a part of your own, such as About us or Our work. It shows above the questions." };

function ItemList({ list, rows, onAdd, onEdit, onCopy, onMove, onDelete, onToggle }: { list: List; rows: Row[]; onToggle: (id: number, on: boolean) => void; onAdd: () => void; onEdit: (id: number) => void; onCopy?: (id: number) => void; onMove: (id: number, to: "up" | "down") => void; onDelete: (id: number, name: string) => void }) {
  return (
    <div className="border-b border-line p-5 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <Heading>{{ contacts: "Contact details", questions: "All questions", sections: "Your sections" }[list]}</Heading>
        <button type="button" onClick={onAdd} className={secondaryClass}><Icon name="plus" className="size-4" />Add {list === "contacts" ? "contact" : ONE[list]}</button>
      </div>
      {rows.length === 0 && <p className="mt-4 rounded-control border border-dashed border-field px-4 py-6 text-center text-cell text-ink-meta">{EMPTY[list]}</p>}
      <ul className="mt-4 space-y-2">
        {rows.map(({ id, name, note, icon, active }, i) => (
          <li key={id} className={`rounded-control border border-line bg-canvas transition-colors hover:border-field ${active === undefined ? "flex items-center pr-1.5" : ""}`}>
            <button type="button" onClick={() => onEdit(id)} aria-label={`Edit ${name}`} className="flex min-h-12 w-full min-w-0 flex-1 items-center gap-3 rounded-control px-3 py-2 text-left text-cell font-medium text-ink hover:text-primary-deep">
              {icon && <Icon name={icon} className="size-4 text-ink-meta" />}
              <span className="min-w-0"><span className={`line-clamp-2 wrap-anywhere ${active === false ? "text-ink-meta" : ""}`}>{name}</span>{note && <span className="block truncate text-helper font-normal text-ink-meta">{note}</span>}</span>
            </button>
            <div className={active === undefined ? "flex shrink-0" : "flex items-center border-t border-line py-1.5 pr-1.5 pl-3"}>
              {active !== undefined && <><Toggle on={active} label={`Show ${name} on the website`} onToggle={(on) => onToggle(id, on)} /><span className="mr-auto ml-2.5 text-helper text-ink-meta">{active ? "On the website" : "Turned off"}</span></>}
              <button type="button" disabled={i === 0} onClick={() => onMove(id, "up")} aria-label={`Move ${name} up`} title="Move up" className={ROW_BUTTON}><Icon name="up" className="size-4" /></button>
              <button type="button" disabled={i === rows.length - 1} onClick={() => onMove(id, "down")} aria-label={`Move ${name} down`} title="Move down" className={ROW_BUTTON}><Icon name="down" className="size-4" /></button>
              {onCopy && <button type="button" onClick={() => onCopy(id)} aria-label={`Copy ${name}`} title="Copy" className={ROW_BUTTON}><Icon name="copy" className="size-4" /></button>}
              <button type="button" onClick={() => onDelete(id, name)} aria-label={`Delete ${name}`} title="Delete" className={`${ROW_BUTTON} hover:bg-danger-soft hover:text-danger`}><Icon name="delete" className="size-4" /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ItemForm({ item, errors, onItem, onBack }: { item: Small; errors: Errors; onItem: (item: Item, key: string) => void; onBack: () => void }) {
  const set = (key: string) => (value: string) => onItem({ ...item, changed: true, row: { ...item.row, [key]: value } } as Item, key);
  return (
    <div className="p-5">
      <button type="button" onClick={onBack} className="-ml-2 inline-flex h-9 items-center gap-1 rounded-control pr-3 pl-1.5 text-cell font-medium text-primary-deep hover:bg-band-blue"><Icon name="arrow" className="size-4" />{PARTS[item.list === "contacts" ? "contact" : item.list].name}</button>
      <div className="mt-3"><Heading>{item.row.id ? `Edit ${ONE[item.list]}` : `New ${ONE[item.list]}`}</Heading></div>
      <div className="mt-4 space-y-4">
        {item.list === "questions" ? (
          <>
            <Box id="item-question" label="Question" value={item.row.question} max={150} error={errors.question} onValue={set("question")} />
            <Box id="item-answer" label="Answer" value={item.row.answer} max={500} long error={errors.answer} onValue={set("answer")} />
          </>
        ) : (
          <>
            <div>
              <label htmlFor="item-kind" className="mb-1.5 block text-cell font-medium text-ink">Type</label>
              <select id="item-kind" value={item.row.kind} onChange={({ target }) => set("kind")(target.value)} className={`${inputClass} w-full border-field`}>{Object.entries(CONTACTS).map(([kind, { name }]) => <option key={kind} value={kind}>{name}</option>)}</select>
            </div>
            <Box id="item-value" label={CONTACTS[item.row.kind].name} value={item.row.value} max={300} long={"long" in CONTACTS[item.row.kind]} placeholder={CONTACTS[item.row.kind].example} error={errors.value} onValue={set("value")} />
            {CONTACTS[item.row.kind].column !== "social" && <Box id="item-label" label="Label, such as Office or Accounts" value={item.row.label} max={40} error={errors.label} onValue={set("label")} />}
          </>
        )}
      </div>
    </div>
  );
}

/** A picture that was just chosen is in the text itself; a saved one is on the server. */
const pictureOf = ({ id, image }: { id: number; image: string }) => (image.startsWith("data:") ? image : `/api/site/image/${id}?${image}`);

const DEVICES = { computer: 1280, phone: 390 };

/** The website at the width of a computer or a phone, made smaller to fit. */
function Preview({ shown, trips, onPick, className }: { shown: Shown; trips: number; onPick: (from: FromPreview) => void; className: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [device, setDevice] = useState<keyof typeof DEVICES>("computer");
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [starts, setStarts] = useState(0);
  const [address, setAddress] = useState("");
  const visible = room.width > 0;
  const pane = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });

  useEffect(() => {
    if (innerWidth < 1024) setDevice("phone");
    setAddress(location.host.replace(/^admin\./, ""));
    const watch = new ResizeObserver(([{ contentRect }]) => setRoom({ width: contentRect.width, height: contentRect.height }));
    watch.observe(pane.current!);
    const listen = ({ source, origin, data }: MessageEvent<FromPreview>) => {
      if (origin !== location.origin || source !== frame.current?.contentWindow) return;
      if ("ready" in data) setStarts((count) => count + 1);
      else pick.current(data);
    };
    addEventListener("message", listen);
    return () => {
      watch.disconnect();
      removeEventListener("message", listen);
    };
  }, []);
  useEffect(() => {
    // Goes to the part again on another screen, and when the preview comes into view
    if (starts && visible) frame.current?.contentWindow?.postMessage({ ...shown, at: { ...shown.at, id: `${shown.at.id} ${device}` } } satisfies Shown, location.origin);
  }, [shown, starts, device, visible]);

  const width = DEVICES[device];
  const phone = device === "phone";
  // The bar of a browser, or the edge of a phone
  const [bar, edge] = phone ? [0, 8] : [36, 0];
  const space = { width: room.width - 2 * edge, height: room.height - bar - 2 * edge };
  const scale = Math.max(0.05, Math.min(1, space.width / width, phone ? space.height / 800 : 1)) || 1;
  const height = phone ? 800 * scale : Math.max(0, space.height);
  return (
    <section aria-label="Preview" className={`relative flex min-h-0 min-w-0 flex-1 flex-col overflow-clip bg-steel-1 bg-[radial-gradient(var(--color-steel-2)_1px,transparent_1px)] bg-size-[18px_18px] ${className}`}>
      <div className="flex h-14 shrink-0 items-center gap-3 px-4 lg:px-5">
        <p className="mr-auto flex min-w-0 items-center gap-2 text-cell text-ink-list"><span className="flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-canvas px-2.5 font-semibold text-ink"><span className="size-2 rounded-full bg-ok" aria-hidden="true" />Live preview</span><span className="truncate max-sm:hidden">{shown.at.section === undefined ? "Click any text to edit it" : "Click a block to edit it, drag to move it"}</span></p>
        <Switch label="Screen" value={device} options={{ computer: "Computer", phone: "Phone" }} onValue={setDevice} className="shadow-card" />
      </div>
      <div className="min-h-0 flex-1 px-4 pb-4 lg:px-5 lg:pb-5">
        <div ref={pane} className="relative size-full">
          <div className={`mx-auto w-fit overflow-clip shadow-[0_0_0_1px_var(--color-steel-2),0_16px_40px_rgb(20_36_58/0.2)] ${phone ? "rounded-[1.75rem] bg-sidebar" : "rounded-media bg-canvas"}`} style={{ padding: edge }}>
            {!phone && (
              <div className="flex items-center gap-1.5 border-b border-line bg-chrome px-3.5" style={{ height: bar }} aria-hidden="true">
                {["#f0655a", "#ffc93c", "#5bb567"].map((colour) => <span key={colour} className="size-2.5 rounded-full" style={{ background: colour }} />)}
                <span className="mx-auto flex h-6 w-1/2 max-w-80 items-center justify-center gap-1.5 rounded-full bg-canvas px-3 text-helper text-ink-meta"><Icon name="globe" className="size-3" /><span className="truncate">{address}</span></span>
                <span className="w-9" />
              </div>
            )}
            {/* clip, not hidden: scrolling inside the website would move a hidden box too */}
            <div className={`overflow-clip bg-canvas ${phone ? "rounded-[1.25rem]" : ""}`} style={{ width: Math.max(0, width * scale), height }}>
              <iframe ref={frame} src="/portal/website/preview" title="The website with your changes" className="origin-top-left border-0" style={{ width, height: height / scale, transform: `scale(${scale})` }} />
            </div>
          </div>
        </div>
      </div>
      {trips > 0 && (
        <div key={trips} className="save-trip pointer-events-none absolute inset-x-0 bottom-0 h-13 bg-linear-to-b from-ink-list to-ink-body shadow-[0_-10px_30px_rgb(20_36_58/0.25)]" aria-hidden="true">
          <span className="absolute inset-x-0 bottom-3 h-1 bg-[repeating-linear-gradient(90deg,#fff_0_40px,transparent_40px_90px)]" />
          <Truck line="TRANSPORT" className="save-lorry absolute bottom-4 w-44" />
        </div>
      )}
    </section>
  );
}
