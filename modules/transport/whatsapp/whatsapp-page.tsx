"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, DataTable, statusColumn, statusFilter } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, StatusField, ViewDialog, type FormValues } from "@/components/ui/dialog";
import { Field, TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { WhatsappConnection } from "../../whatsapp/connection";
import { MAX_MESSAGE } from "../../whatsapp/status";
import { formatPhone } from "../contact";
import { tripRef } from "../ledger/ledger";
import { TwoLines } from "../ledger/ledger-page";
import { API, useTransport } from "../store";
import { blanksFor, EVENTS, letters, RECIPIENTS, whenOf, type Event, type Recipient, type SentMessage, type Template } from "./message";

const VIEWS = { messages: "Messages", sent: "Sent messages", connection: "Connection" };

/** What Transport sends on WhatsApp, what went out, and the number it goes from. */
export function WhatsappPage({ view }: { view: string }) {
  const current = view in VIEWS ? (view as keyof typeof VIEWS) : "messages";
  return (
    <>
      <Tabs label="WhatsApp" current={current} tabs={VIEWS} href={(key) => `/transport/whatsapp?view=${key}`} />
      {current === "messages" ? <Templates /> : current === "sent" ? <Sent /> : <WhatsappConnection api={API} />}
    </>
  );
}

const sendTo = ({ recipient, phone }: Template) => (recipient === "other" ? formatPhone(phone) : RECIPIENTS[recipient]);

function Templates() {
  const { templates, send } = useTransport();
  const [open, setOpen] = useState<{ mode: "view" | "form" | "delete"; row?: Template } | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const close = () => setOpen(null);
  const row = open?.row;

  async function save(values: FormValues) {
    const { id, errors } = await (row ? send("PUT", `/templates/${row.id}`, values) : send("POST", "/templates", values));
    if (id) {
      if (!row) setAdded(id);
      notify(`${values.name.trim()} ${row ? "updated" : "added"}`);
    }
    return errors;
  }
  const mark = async (picked: Template[], active: boolean) => {
    try {
      await send("PUT", "/templates/active", { ids: picked.map(({ id }) => id), active });
      notify(`${picked.length === 1 ? picked[0].name : `${picked.length} messages`} marked ${active ? "active" : "inactive"}`);
    } catch (error) {
      notify((error as Error).message);
    }
  };

  return (
    <>
      <DataTable
        noun={["message", "messages"]}
        icon="message"
        rows={templates}
        columns={[
          { label: "Message", cell: ({ name }) => name, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
          { label: "Send to", cell: sendTo, value: sendTo },
          { label: "When", cell: (one) => <span title={whenOf(one)}>{whenOf(one)}</span>, value: whenOf },
          statusColumn,
        ]}
        name={({ name }) => name}
        emptyHint="Add a message, and choose who gets it and when."
        search={{ hint: "Search messages", text: (one) => [one.name, sendTo(one), whenOf(one), one.message].join(" ") }}
        filter={statusFilter}
        exportName="whatsapp-messages"
        bulk={[{ label: "Mark active", run: (picked) => mark(picked, true) }, { label: "Mark inactive", run: (picked) => mark(picked, false) }]}
        added={added}
        onAdd={() => setOpen({ mode: "form" })}
        view={(one) => setOpen({ mode: "view", row: one })}
        onDelete={(one) => setOpen({ mode: "delete", row: one })}
        action={(one) => <button type="button" role="switch" aria-checked={one.active} onClick={() => mark([one], !one.active)} aria-label={`${one.name} active`} title={one.active ? "Turn off" : "Turn on"} className={`my-auto mr-2 inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${one.active ? "bg-ok" : "bg-field"}`}><span className={`size-4 rounded-full bg-canvas transition-transform ${one.active ? "translate-x-4" : ""}`} /></button>}
      />
      {open?.mode === "form" && <TemplateForm template={row} onSubmit={save} onClose={close} />}
      {open?.mode === "view" && row && (
        <ViewDialog
          title={row.name}
          onEdit={() => setOpen({ mode: "form", row })}
          onClose={close}
          facts={[["Send to", sendTo(row)], ["Status", row.active ? "Active" : "Inactive"], ["When", whenOf(row)], ["Message", <span key="message" className="whitespace-pre-wrap">{row.message}</span>]]}
        />
      )}
      {open?.mode === "delete" && row && (
        <ConfirmDialog
          title="Delete this message?"
          message={`${row.name} will not be sent any more. Messages already sent stay in the list.`}
          confirm={{
            label: "Delete",
            danger: true,
            run: async () => {
              await send("DELETE", `/templates/${row.id}`);
              notify(`${row.name} deleted`);
            },
          }}
          onClose={close}
        />
      )}
      {toast}
    </>
  );
}

function TemplateForm({ template, onSubmit, onClose }: { template?: Template; onSubmit: (values: FormValues) => Promise<Record<string, string>>; onClose: () => void }) {
  const lists = useTransport();
  const [event, setEvent] = useState<Event>(template?.event ?? "booked");
  const [recipient, setRecipient] = useState<Recipient>(template?.recipient ?? "party");
  const [message, setMessage] = useState(template?.message ?? "Hello {name},\n\n\n\nJoy Guru Transport");
  // Until someone clicks in the text, a blank goes under the greeting, or at the end of a saved message
  useEffect(() => {
    const at = template ? template.message.length : "Hello {name},\n\n".length;
    (document.getElementById("form-message") as HTMLTextAreaElement).setSelectionRange(at, at);
  }, [template]);
  // Shown with the newest booking that has a lorry, so every blank has something in it
  const trip = lists.trips.findLast(({ transporterId }) => transporterId) ?? lists.trips.at(-1);
  const example = trip && letters({ id: 0, name: "", event, recipient, phone: "", days: 0, time: "", message }, trip, lists)[0]?.text;

  return (
    <FormDialog title={template ? "Edit message" : "Add message"} submitLabel={template ? "Save changes" : "Add message"} onSubmit={onSubmit} onClose={onClose}>
      {(field) => {
        const text = field("message");
        /** Puts a blank where the cursor is. */
        function insert(blank: string) {
          const box = document.getElementById(text.id) as HTMLTextAreaElement;
          box.focus();
          box.setRangeText(`{${blank}}`, box.selectionStart, box.selectionEnd, "end");
          setMessage(box.value);
          text.onChange();
        }
        return (
          <>
            <Field {...field("name")} label="Name" defaultValue={template?.name} maxLength={60} autoFocus />
            <StatusField active={template?.active} />
            <SelectField {...field("event")} label="When to send" defaultValue={event} onChange={(value) => { field("event").onChange(); field("recipient").onChange(); setEvent(value as Event); }} options={Object.entries(EVENTS)} />
            <SelectField {...field("recipient")} label="Send to" defaultValue={recipient} onChange={(value) => { field("recipient").onChange(); text.onChange(); setRecipient(value as Recipient); }} options={Object.entries(RECIPIENTS)} />
            {event === "pending" && (
              <>
                <Field {...field("days")} label="Days after delivery" inputMode="numeric" defaultValue={template?.event === "pending" ? template.days : 7} maxLength={3} hint="Sent once for each booking." />
                <Field {...field("time")} label="Time" type="time" defaultValue={template?.time || "10:00"} />
              </>
            )}
            {recipient === "other" && <Field {...field("phone")} label="Phone" type="tel" defaultValue={template?.phone} maxLength={16} />}
            <div className="sm:col-span-2">
              <TextArea {...text} label="Message" value={message} onChange={(change) => { text.onChange(); setMessage(change.target.value); }} rows={9} maxLength={MAX_MESSAGE} />
              <p className="mt-2 mb-1.5 text-helper text-ink-meta">Fill in from the booking</p>
              <div className="flex flex-wrap gap-1.5">
                {blanksFor(recipient).map((blank) => <button key={blank} type="button" onClick={() => insert(blank)} className="h-7 rounded-full border border-field px-2.5 text-helper text-ink-list transition-colors hover:border-primary hover:text-primary-deep">{blank}</button>)}
              </div>
            </div>
            {example && (
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-cell font-medium text-ink">Preview with {tripRef(trip.id)}</p>
                <p className="rounded-control bg-ok-soft px-4 py-3 text-cell break-words whitespace-pre-wrap text-ink">{example}</p>
              </div>
            )}
          </>
        );
      }}
    </FormDialog>
  );
}

const TONES = { Waiting: "wait", Sending: "info", Sent: "ok", Failed: "danger", Opened: "neutral" } as const;
const LABELS: Record<SentMessage["status"], string> = { Waiting: "Waiting", Sending: "Sending", Sent: "Sent", Failed: "Not sent", Opened: "Opened in own WhatsApp" };
const timeOf = ({ at }: SentMessage) => new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const dayOf = ({ at }: SentMessage) => new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** The newest messages. Kept up to date while open, as they go out one at a time. */
function Sent() {
  const { send } = useTransport();
  const [rows, setRows] = useState<SentMessage[]>();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<SentMessage | null>(null);
  const [toast, notify] = useToast();
  const load = useCallback(async () => {
    const found = await fetch(`${API}/messages`, { cache: "no-store" }).then((response) => (response.ok ? (response.json() as Promise<SentMessage[]>) : null)).catch(() => null);
    setFailed(!found);
    if (found) setRows(found);
  }, []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  async function retry({ id, name }: SentMessage) {
    try {
      await send("POST", `/messages/${id}/retry`);
      notify(`Sending to ${name} again`);
    } catch (error) {
      notify((error as Error).message);
    }
    await load();
  }

  const problem = failed && <LoadFailed stale={Boolean(rows)} onRetry={load} />;
  if (!rows) return problem || <Loading />;
  return (
    <>
      {problem}
      <DataTable
        noun={["message", "messages"]}
        icon="message"
        rows={rows}
        columns={[
          { label: "To", cell: ({ name, phone }) => <TwoLines top={name} below={formatPhone(phone)} />, value: ({ name, phone }) => `${name}, ${phone}` },
          { label: "Message", cell: ({ title }) => title, value: ({ title }) => title },
          { label: "Booking", cell: ({ tripId }) => <Link href={`/transport/transport-bookings/${tripId}`} className="text-primary-deep hover:underline">{tripRef(tripId)}</Link>, value: ({ tripId }) => tripRef(tripId) },
          { label: "Time", cell: timeOf, value: timeOf, compare: (a, b) => b.at.localeCompare(a.at) },
          { label: "Status", cell: ({ status, problem: why }) => <span title={why}><Badge tone={TONES[status]}>{LABELS[status]}</Badge></span>, value: ({ status }) => LABELS[status] },
        ]}
        name={({ title, name }) => `${title} to ${name}`}
        emptyHint="Messages appear here once one is sent."
        search={{ hint: "Search name, phone or booking", text: ({ name, phone, tripId, title, text }) => [name, phone, tripRef(tripId), title, text].join(" ") }}
        filter={{ label: "All statuses", options: Object.entries(LABELS), match: ({ status }, choice) => status === choice }}
        date={dayOf}
        exportName="sent-messages"
        view={setOpen}
        action={(row) => row.status === "Failed" && row.phone && <button type="button" onClick={() => retry(row)} aria-label={`Send ${row.title} to ${row.name} again`} title="Send again" className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-ok-soft hover:text-ok"><Icon name="undo" className="size-4" /></button>}
      />
      {open && (
        <ViewDialog
          title={open.title}
          onClose={() => setOpen(null)}
          facts={[["To", `${open.name}, ${formatPhone(open.phone)}`], ["Booking", tripRef(open.tripId)], ["Status", LABELS[open.status]], ["Time", timeOf(open)], ...(open.problem ? [["Problem", open.problem] as [string, string]] : []), ["Text", <span key="text" className="whitespace-pre-wrap">{open.text}</span>]]}
        />
      )}
      {toast}
    </>
  );
}
