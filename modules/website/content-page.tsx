"use client";

import { useState, type FormEvent } from "react";
import { Button, secondaryClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, type FieldProps } from "@/components/ui/dialog";
import { Field, inputClass } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { Panel } from "@/components/ui/panel";
import { RichField } from "@/components/ui/rich-text";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useRecords, type Send } from "@/lib/records";
import { MAX_IMAGE, TEXTS, type Group, type Question, type Section, type Site, type Texts } from "./content";

const VIEWS = { contact: "Contact", top: "Top of the page", plan: "Plan a load", owners: "Lorry owners", questions: "Questions", sections: "Extra sections", names: "Menu and Google" };

/** Where the owner changes the public website. What is saved is on the website at once. */
export function ContentPage({ view }: { view: string }) {
  const { records, failed, load, send } = useRecords<Site>("/api/website");
  const [toast, notify] = useToast();
  const current = view in VIEWS ? (view as keyof typeof VIEWS) : "contact";
  const problem = failed && <LoadFailed stale={Boolean(records)} onRetry={load} />;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-page tracking-tight text-ink">Website</h1>
        {/* The portal is on admin.domain.com and the website on domain.com. In the office both are on one address */}
        <button type="button" onClick={() => open(`${location.protocol}//${location.host.replace(/^admin\./, "")}/`, "_blank", "noopener")} className={secondaryClass}><Icon name="view" className="size-4" />View website</button>
      </div>
      <Tabs label="Parts of the website" current={current} tabs={VIEWS} href={(key) => `/portal/website?view=${key}`} />
      {problem}
      {!records && !problem && <Loading />}
      {records && (current === "questions" ? <Questions rows={records.questions} send={send} notify={notify} /> : current === "sections" ? <Sections rows={records.sections} send={send} notify={notify} /> : <TextForm key={current} group={current} texts={records.texts} send={send} notify={notify} />)}
      {toast}
    </>
  );
}

type Tools = { send: Send; notify: (message: string) => void };

const TextBox = ({ id, name, label, error, onChange, ...props }: FieldProps & { label: string; defaultValue?: string; maxLength: number }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-cell font-medium text-ink">{label}</label>
    <textarea {...props} id={id} name={name} onChange={onChange} rows={3} aria-invalid={error ? true : undefined} aria-describedby={`${id}-message`} className={`${inputClass} h-auto! w-full py-2.5 ${error ? "border-danger" : "border-field"}`} />
    <p id={`${id}-message`} aria-live="polite" className={`text-helper text-danger ${error ? "mt-1.5" : ""}`}>{error}</p>
  </div>
);

/** All the texts of one tab. */
function TextForm({ group, texts, send, notify }: Tools & { group: Group; texts: Texts }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setFailed("");
    try {
      const { errors: found } = await send("PUT", "/texts", { ...Object.fromEntries(new FormData(form)), group });
      setErrors(found);
      const wrong = Object.keys(found)[0];
      if (wrong) form.querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus();
      else notify(`${VIEWS[group]} saved`);
    } catch (error) {
      setFailed((error as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <form onSubmit={save} noValidate autoComplete="off">
      <Panel title={VIEWS[group]}>
        <div className="grid gap-x-5 gap-y-4 border-t border-line p-5 md:grid-cols-2">
          {Object.entries(TEXTS[group]).map(([name, { label, max, long }]: [string, { label: string; max: number; long?: true }]) => {
            const props = { id: `text-${name}`, name, label, maxLength: max, error: errors[name], defaultValue: texts[name as keyof Texts], onChange: () => setErrors((now) => ({ ...now, [name]: "" })) };
            return long ? <div key={name} className="md:col-span-2"><TextBox {...props} /></div> : <Field key={name} {...props} />;
          })}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line bg-thead px-5 py-3.5">
          {failed && <p role="alert" className="mr-auto text-cell text-danger">{failed}</p>}
          <Button type="submit" loading={saving} loadingLabel="Saving">Save changes</Button>
        </div>
      </Panel>
    </form>
  );
}

/** Row buttons that change the order on the website. */
function Order({ path, name, first, last, send, notify }: Tools & { path: string; name: string; first: boolean; last: boolean }) {
  return (["up", "down"] as const).map((to) => (
    <button key={to} type="button" disabled={to === "up" ? first : last} onClick={() => send("POST", `${path}/move`, { to }).catch((error: Error) => notify(error.message))} aria-label={`Move ${name} ${to}`} title={`Move ${to}`} className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-band-blue hover:text-primary-deep disabled:opacity-30"><Icon name={to} className="size-4" /></button>
  ));
}

const EditButton = ({ name, onClick }: { name: string; onClick: () => void }) => <button type="button" onClick={onClick} aria-label={`Edit ${name}`} title="Edit" className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-band-blue hover:text-primary-deep"><Icon name="edit" className="size-4" /></button>;

type Open<Row> = { mode: "form" | "delete"; row?: Row } | null;

function Questions({ rows, send, notify }: Tools & { rows: Question[] }) {
  const [open, setOpen] = useState<Open<Question>>(null);
  const row = open?.row;
  const close = () => setOpen(null);
  return (
    <>
      <DataTable
        title="Questions"
        noun={["question", "questions"]}
        icon="message"
        rows={rows}
        columns={[
          { label: "Question", cell: ({ question }) => <span title={question}>{question}</span>, value: ({ question }) => question },
          { label: "Answer", cell: ({ answer }) => <span title={answer}>{answer}</span>, value: ({ answer }) => answer },
        ]}
        name={({ question }) => question}
        emptyHint="Without questions, this part is left off the website."
        onAdd={() => setOpen({ mode: "form" })}
        onDelete={(one) => setOpen({ mode: "delete", row: one })}
        action={(one) => <><Order path={`/questions/${one.id}`} name={one.question} first={one === rows[0]} last={one === rows.at(-1)} send={send} notify={notify} /><EditButton name={one.question} onClick={() => setOpen({ mode: "form", row: one })} /></>}
      />
      {open?.mode === "form" && (
        <FormDialog
          title={row ? "Edit question" : "Add question"}
          submitLabel={row ? "Save changes" : "Add question"}
          onSubmit={async (values) => {
            const { id, errors } = await (row ? send("PUT", `/questions/${row.id}`, values) : send("POST", "/questions", values));
            if (id) notify(row ? "Question saved" : "Question added");
            return errors;
          }}
          onClose={close}
        >
          {(field) => (
            <div className="space-y-4 sm:col-span-2">
              <Field {...field("question")} label="Question" defaultValue={row?.question} maxLength={150} autoFocus />
              <TextBox {...field("answer")} label="Answer" defaultValue={row?.answer} maxLength={500} />
            </div>
          )}
        </FormDialog>
      )}
      {open?.mode === "delete" && row && <Delete what="question" name={row.question} run={async () => { await send("DELETE", `/questions/${row.id}`); notify("Question deleted"); }} onClose={close} />}
    </>
  );
}

const Delete = ({ what, name, run, onClose }: { what: string; name: string; run: () => Promise<void>; onClose: () => void }) => <ConfirmDialog title={`Delete this ${what}?`} message={`“${name}” will be taken off the website. This cannot be undone.`} confirm={{ label: "Delete", danger: true, run }} onClose={onClose} />;

/** Shrinks a photo until it can be saved, and gives it as base64. */
async function shrink(file: File) {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return null;
  const canvas = document.createElement("canvas");
  for (let side = 1600; side >= 400; side *= 0.75) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#ffffff"; // behind a see-through picture
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
    if (data.length * 0.75 <= MAX_IMAGE) return data;
  }
  return null;
}

function Sections({ rows, send, notify }: Tools & { rows: Section[] }) {
  const [open, setOpen] = useState<Open<Section>>(null);
  const row = open?.row;
  const close = () => setOpen(null);
  return (
    <>
      <DataTable
        title="Extra sections"
        noun={["section", "sections"]}
        icon="columns"
        rows={rows}
        columns={[
          // eslint-disable-next-line @next/next/no-img-element
          { label: "Heading", cell: ({ id, title, image }) => <span className="flex items-center gap-3">{image && <img src={`/api/site/image/${id}?${image}`} alt="" className="h-9 w-14 rounded-control object-cover" />}{title}</span>, value: ({ title }) => title },
          { label: "Text", cell: ({ text }) => text.replace(/<[^>]*>/g, " ").replaceAll("&nbsp;", " ").replaceAll("&amp;", "&"), value: ({ text }) => text },
        ]}
        name={({ title }) => title}
        emptyHint="Add a part of your own, such as About us or Our work. It shows above the questions."
        onAdd={() => setOpen({ mode: "form" })}
        onDelete={(one) => setOpen({ mode: "delete", row: one })}
        action={(one) => <><Order path={`/sections/${one.id}`} name={one.title} first={one === rows[0]} last={one === rows.at(-1)} send={send} notify={notify} /><EditButton name={one.title} onClick={() => setOpen({ mode: "form", row: one })} /></>}
      />
      {open?.mode === "form" && (
        <FormDialog
          title={row ? "Edit section" : "Add section"}
          submitLabel={row ? "Save changes" : "Add section"}
          onSubmit={async ({ picture, ...values }) => {
            const file = picture as unknown as File;
            const data = file?.size ? await shrink(file) : "";
            if (data === null) return { picture: "This picture could not be read. Choose a JPG, PNG or WebP." };
            const { id, errors } = await (row ? send("PUT", `/sections/${row.id}`, { ...values, data }) : send("POST", "/sections", { ...values, data }));
            if (id) notify(row ? "Section saved" : "Section added");
            return errors;
          }}
          onClose={close}
        >
          {(field) => (
            <>
              <div className="sm:col-span-2"><Field {...field("title")} label="Heading" defaultValue={row?.title} maxLength={100} autoFocus /></div>
              <div className="sm:col-span-2"><RichField {...field("text")} label="Text" defaultValue={row?.text} /></div>
              <Field {...field("picture")} label={row?.image ? "New picture" : "Picture"} type="file" accept="image/jpeg,image/png,image/webp" className="py-2 file:mr-3 file:font-medium" />
              <Field {...field("alt")} label="Picture in words" defaultValue={row?.alt} maxLength={200} hint="Read out to people who cannot see it." />
              {row?.image && <SelectField {...field("noPicture")} label="Current picture" options={[["no", "Keep"], ["yes", "Remove"]]} />}
            </>
          )}
        </FormDialog>
      )}
      {open?.mode === "delete" && row && <Delete what="section" name={row.title} run={async () => { await send("DELETE", `/sections/${row.id}`); notify("Section deleted"); }} onClose={close} />}
    </>
  );
}
