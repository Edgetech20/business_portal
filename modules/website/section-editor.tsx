"use client";

import { useState } from "react";
import { secondaryClass } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { RichField } from "@/components/ui/rich-text";
import type { Send } from "@/lib/records";
import { cleanRich } from "@/lib/rich-text";
import type { Section } from "./content";
import { Box, Heading, ROW_BUTTON, shrink, Switch } from "./controls";
import { ALIGN, BLOCKS, fieldsOf, LOOK, MAX_BLOCKS, newBlock, newKey, PRESETS, readTable, type Block, type BlockType, type Design, type Field } from "./design";
import { SectionView } from "./section-view";

/** A section being edited, with the designs to go back and forward to. */
export type Draft = { row: Section; past: Design[]; future: Design[]; /** The field typed in last, so a whole text is one step back. */ typing: string; /** Counts the steps back and forward, which fill the fields again. */ jumps: number };
export const draftOf = (row: Section): Draft => ({ row, past: [], future: [], typing: "", jumps: 0 });
const STEPS = 60;

export const drawn = (draft: Draft, design: Design, typing = ""): Draft => ({
  ...draft, typing, row: { ...draft.row, design }, future: [],
  past: typing && typing === draft.typing ? draft.past : [...draft.past, draft.row.design].slice(-STEPS),
});
const back = ({ row, past, future, jumps }: Draft): Draft => ({ row: { ...row, design: past.at(-1)! }, past: past.slice(0, -1), future: [row.design, ...future], typing: "", jumps: jumps + 1 });
const forward = ({ row, past, future, jumps }: Draft): Draft => ({ row: { ...row, design: future[0] }, past: [...past, row.design], future: future.slice(1), typing: "", jumps: jumps + 1 });

export const changeBlock = (design: Design, key: string, change: Partial<Block>): Design => ({ ...design, blocks: design.blocks.map((one) => (one.key === key ? { ...one, ...change } : one)) });
export function moveBlock(design: Design, key: string, to: number): Design {
  const block = design.blocks.find((one) => one.key === key);
  if (!block) return design;
  const blocks = design.blocks.filter((one) => one !== block);
  blocks.splice(Math.max(0, to), 0, block);
  return { ...design, blocks };
}

const [THUMB, PAGE] = [264, 1200];
/** Every ready-made design, drawn small. */
export function PresetDialog({ onChoose, onClose }: { onChoose: (title: string, design: Design) => void; onClose: () => void }) {
  const [all] = useState(() => PRESETS.map(({ name, make }) => ({ name, design: make() })));
  return (
    <Dialog title="Choose a design" size="wide" onClose={onClose}>
      {(close) => (
        <ul className="grid min-h-0 grid-cols-[repeat(auto-fill,264px)] justify-center gap-5 overflow-y-auto p-5 sm:p-6">
          {all.map(({ name, design }, i) => (
            <li key={name} className="relative">
              <div inert aria-hidden="true" className="flex h-38 items-center overflow-hidden rounded-control border border-line bg-band">
                {design.blocks.length ? (
                  <div style={{ width: THUMB }} className="max-h-full"><div style={{ width: PAGE, zoom: THUMB / PAGE }}><SectionView id={-1 - i} design={design} pictures="" places={{}} sketch /></div></div>
                ) : <Icon name="plus" className="mx-auto size-9 text-ink-meta" />}
              </div>
              <button type="button" onClick={() => { onChoose(name === "Blank canvas" ? "" : name, design); close(); }} className="mt-2 text-cell font-medium text-ink after:absolute after:inset-0 after:rounded-control hover:text-primary-deep hover:after:ring-2 hover:after:ring-primary focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary">{name}</button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

const WIDTHS: Record<string, string> = { 3: "¼", 4: "⅓", 6: "½", 8: "⅔", 9: "¾", 12: "Full" };
const wordsOf = ({ type, fields }: Block) => {
  const first = Object.entries(fieldsOf(type)).filter(([, { as }]) => as === "line" || as === "long" || as === "rich").map(([name]) => fields[name]).find(Boolean) ?? "";
  return first.replace(/<[^>]*>|&nbsp;/g, " ").trim();
};

type Props = { draft: Draft; block: string; errors: Record<string, string>; send: Send; onDraft: (draft: Draft, key?: string) => void; onBlock: (key: string) => void; onBack: () => void };

export function SectionEditor({ draft, block: chosen, errors, send, onDraft, onBlock, onBack }: Props) {
  const [tab, setTab] = useState<"blocks" | "style">("blocks");
  const { row, past, future, jumps } = draft;
  const { design } = row;
  const block = design.blocks.find(({ key }) => key === chosen);
  const change = (next: Design, typing?: string) => onDraft(drawn(draft, next, typing), typing);
  const at = block ? design.blocks.indexOf(block) : -1;
  const full = design.blocks.length >= MAX_BLOCKS;
  const insert = (one: Block, place: number) => { change({ ...design, blocks: design.blocks.toSpliced(place, 0, one) }); onBlock(one.key); };
  const actions = (one: Block, i: number) => {
    const name = `${BLOCKS[one.type].name} ${i + 1}`;
    return (
      <div className="flex shrink-0">
        <button type="button" disabled={i === 0} onClick={() => change(moveBlock(design, one.key, i - 1))} aria-label={`Move ${name} up`} title="Move up" className={ROW_BUTTON}><Icon name="up" className="size-4" /></button>
        <button type="button" disabled={i === design.blocks.length - 1} onClick={() => change(moveBlock(design, one.key, i + 1))} aria-label={`Move ${name} down`} title="Move down" className={ROW_BUTTON}><Icon name="down" className="size-4" /></button>
        <button type="button" disabled={full} onClick={() => insert({ ...one, key: newKey() }, i + 1)} aria-label={`Copy ${name}`} title="Copy" className={ROW_BUTTON}><Icon name="copy" className="size-4" /></button>
        <button type="button" onClick={() => { change({ ...design, blocks: design.blocks.filter((other) => other !== one) }); onBlock(""); }} aria-label={`Delete ${name}`} title="Delete" className={`${ROW_BUTTON} hover:bg-danger-soft hover:text-danger`}><Icon name="delete" className="size-4" /></button>
      </div>
    );
  };
  return (
    <div className="p-5">
      <div className="flex items-center">
        <button type="button" onClick={block ? () => onBlock("") : onBack} className="mr-auto -ml-2 inline-flex h-9 min-w-0 items-center gap-1 rounded-control pr-3 pl-1.5 text-cell font-medium text-primary-deep hover:bg-band-blue"><Icon name="arrow" className="size-4" /><span className="truncate">{block ? row.title || "Section" : "Extra sections"}</span></button>
        <button type="button" disabled={!past.length} onClick={() => onDraft(back(draft))} aria-label="Undo" title="Undo" className={ROW_BUTTON}><Icon name="undo" className="size-4" /></button>
        <button type="button" disabled={!future.length} onClick={() => onDraft(forward(draft))} aria-label="Redo" title="Redo" className={ROW_BUTTON}><Icon name="undo" className="size-4 -scale-x-100" /></button>
      </div>

      {block ? (
        <div key={`${block.key} ${jumps}`}>
          <div className="mt-3 flex items-center justify-between gap-2">
            <Heading>{BLOCKS[block.type].name}</Heading>
            {actions(block, at)}
          </div>
          <div className="mt-4 space-y-5">
            <Fields fields={fieldsOf(block.type)} values={block.fields} id={block.key} errors={errors} send={send} onValue={(name, value) => change(changeBlock(design, block.key, { fields: { ...block.fields, [name]: value } }), `${block.key}.${name}`)} />
            <div className="space-y-5 border-t border-line pt-5">
              <div>
                <p className="mb-1.5 text-cell font-medium text-ink">Width on a computer</p>
                <Switch label="Width on a computer" value={String(block.span)} options={WIDTHS} onValue={(span) => change(changeBlock(design, block.key, { span: Number(span) }))} />
              </div>
              <div>
                <p className="mb-1.5 text-cell font-medium text-ink">Position</p>
                <Switch label="Position" value={block.align} options={ALIGN} onValue={(align) => change(changeBlock(design, block.key, { align }))} />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-3"><Box id="item-title" label="Section name" value={row.title} max={60} error={errors.title} onValue={(title) => onDraft({ ...draft, row: { ...row, title } }, "title")} /></div>
          <Switch label="Section settings" value={tab} options={{ blocks: "Blocks", style: "Style" }} onValue={setTab} className="mt-5" />
          {tab === "style" ? (
            <div key={jumps} className="mt-5 space-y-5"><Fields fields={LOOK} values={design.look} id="look" errors={errors} send={send} onValue={(name, value) => change({ ...design, look: { ...design.look, [name]: value } })} /></div>
          ) : (
            <>
              <ul className="mt-4 space-y-2">
                {design.blocks.map((one, i) => (
                  <li key={one.key} className="flex items-center rounded-control border border-line pr-1 transition-colors hover:border-field">
                    <button type="button" onClick={() => onBlock(one.key)} className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-control px-3 py-1.5 text-left hover:text-primary-deep">
                      <Icon name={BLOCKS[one.type].icon as IconName} className="size-4 text-ink-meta" />
                      <span className="min-w-0"><span className="block truncate text-cell font-medium">{BLOCKS[one.type].name}</span>{wordsOf(one) && <span className="block truncate text-helper text-ink-meta">{wordsOf(one)}</span>}</span>
                    </button>
                    {actions(one, i)}
                  </li>
                ))}
              </ul>
              <div className="mt-6"><Heading>Add a block</Heading></div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {(Object.keys(BLOCKS) as BlockType[]).map((type) => (
                  <button key={type} type="button" disabled={full} onClick={() => insert(newBlock(type), design.blocks.length)} className="flex min-h-19 flex-col items-center justify-center gap-1.5 rounded-control border border-line px-1 py-2 text-center text-helper font-medium text-ink-list transition-colors hover:border-primary hover:bg-band-blue hover:text-primary-deep disabled:opacity-40"><Icon name={BLOCKS[type].icon as IconName} className="size-5" />{BLOCKS[type].name}</button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

const SWATCHES: Record<string, string> = { white: "bg-canvas", grey: "bg-chrome", blue: "bg-primary-deep", navy: "bg-sidebar", yellow: "bg-[#ffc93c]", picture: "bg-band" };

function Fields({ fields, values, id, errors, send, onValue }: { fields: Record<string, Field>; values: Record<string, string>; id: string; errors: Record<string, string>; send: Send; onValue: (name: string, value: string) => void }) {
  const asked = ([name, { when }]: [string, Field]) => {
    if (when && !when.slice(1).includes(values[when[0]])) return false;
    // Where a button goes matters only once it has words
    return !(name === "goes" || name === "link") || values.button !== "";
  };
  return Object.entries(fields).filter(asked).map(([name, { label, as, max, options }]) => {
    const key = `${id}-${name}`;
    const value = values[name];
    const set = (next: string) => onValue(name, next);
    const error = errors[`${id}.${name}`];
    if (as === "line" || as === "long") return <Box key={name} id={key} label={label} value={value} max={max} long={as === "long"} error={error} onValue={set} />;
    if (as === "rich") return <RichField key={name} id={key} name={name} label={label} defaultValue={cleanRich(value)} error={error} onChange={() => {}} onValue={set} />;
    if (as === "picture") return <PictureField key={name} label={label} value={value} send={send} onValue={set} />;
    if (as === "table") return <TableField key={name} label={label} value={value} onValue={set} />;
    if (name === "icon" || name === "back") return (
      <div key={name}>
        <p className="mb-1.5 text-cell font-medium text-ink">{label}</p>
        <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
          {Object.entries(options!).sort(([a], [b]) => Number(/^\d/.test(a)) - Number(/^\d/.test(b))).map(([one, title]) => (
            <button key={one} type="button" title={title} aria-label={title} aria-pressed={one === value} onClick={() => set(one)} className={`flex size-9 items-center justify-center rounded-control border border-field text-cell font-semibold text-ink-list hover:border-primary aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary ${name === "back" ? SWATCHES[one] : ""}`}>
              {name === "back" ? one === "picture" && <Icon name="picture" className="size-4" /> : /^\d$/.test(one) ? one : <Icon name={one === "none" ? "cancel" : (one as IconName)} className="size-4" />}
            </button>
          ))}
        </div>
      </div>
    );
    return Object.keys(options!).length <= 4 ? (
      <div key={name}><p className="mb-1.5 text-cell font-medium text-ink">{label}</p><Switch label={label} value={value} options={options!} onValue={set} tight /></div>
    ) : (
      <div key={name}>
        <label htmlFor={key} className="mb-1.5 block text-cell font-medium text-ink">{label}</label>
        <select id={key} value={value} onChange={({ target }) => set(target.value)} className={`${inputClass} w-full border-field`}>{Object.entries(options!).map(([one, title]) => <option key={one} value={one}>{title}</option>)}</select>
      </div>
    );
  });
}

function PictureField({ label, value, send, onValue }: { label: string; value: string; send: Send; onValue: (id: string) => void }) {
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  async function choose(file?: File) {
    if (!file) return;
    setSending(true);
    setProblem("");
    try {
      const data = await shrink(file);
      if (!data) return setProblem("This picture could not be read. Choose a JPG, PNG or WebP.");
      const { id, errors } = await send("POST", "/pictures", { data: data.split("base64,")[1] });
      if (errors.picture) setProblem(errors.picture);
      else onValue(String(id));
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setSending(false);
    }
  }
  return (
    <div>
      <p className="mb-1.5 text-cell font-medium text-ink">{label}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {value && <img src={`/api/site/picture/${value}`} alt="" className="mb-2.5 max-h-44 w-full rounded-control border border-line object-cover" />}
      <div className="flex gap-2" aria-busy={sending}>
        <label className={`${secondaryClass} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-primary`}><Icon name={value ? "edit" : "plus"} className="size-4" />{sending ? "Adding" : value ? "Change" : "Choose picture"}<input type="file" disabled={sending} accept="image/jpeg,image/png,image/webp" aria-label={label} onChange={({ target }) => { void choose(target.files?.[0]); target.value = ""; }} className="sr-only" /></label>
        {value && <button type="button" onClick={() => onValue("")} className={secondaryClass}>Remove</button>}
      </div>
      <p aria-live="polite" className={`text-helper text-danger ${problem ? "mt-1.5" : ""}`}>{problem}</p>
    </div>
  );
}

function TableField({ label, value, onValue }: { label: string; value: string; onValue: (value: string) => void }) {
  const rows = readTable(value);
  const columns = rows[0].length;
  const put = (next: string[][]) => onValue(JSON.stringify(next));
  const small = `${secondaryClass} h-8! px-2.5!`;
  return (
    <div>
      <p className="mb-1.5 text-cell font-medium text-ink">{label}</p>
      <div className="overflow-x-auto rounded-control border border-field">
        <table className="w-full border-collapse text-cell">
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className={i ? "border-t border-line" : "bg-thead font-semibold"}>
                {row.map((cell, j) => <td key={j} className="border-r border-line p-0"><input value={cell} maxLength={60} aria-label={`Row ${i + 1}, column ${j + 1}`} onChange={({ target }) => put(rows.map((one, r) => (r === i ? one.with(j, target.value) : one)))} className="h-9 w-full min-w-24 bg-transparent px-2.5 text-ink outline-none focus:bg-band-blue" /></td>)}
                <td className="w-8 p-0"><button type="button" disabled={rows.length === 1} onClick={() => put(rows.toSpliced(i, 1))} aria-label={`Delete row ${i + 1}`} title="Delete row" className={ROW_BUTTON}><Icon name="close" className="size-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={rows.length >= 30} onClick={() => put([...rows, Array(columns).fill("")])} className={small}>Add row</button>
        <button type="button" disabled={columns >= 6} onClick={() => put(rows.map((row) => [...row, ""]))} className={small}>Add column</button>
        {columns > 1 && <button type="button" onClick={() => put(rows.map((row) => row.slice(0, -1)))} className={small}>Remove last column</button>}
      </div>
    </div>
  );
}
