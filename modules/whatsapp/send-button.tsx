"use client";

import { useState } from "react";
import { secondaryClass } from "@/components/ui/button";
import { ConfirmDialog, FormDialog, SelectField, type FormErrors } from "@/components/ui/dialog";
import { TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { formatPhone } from "../transport/contact";
import { whatsapp } from "../website/enquiry";
import { MAX_MESSAGE, type WhatsappStatus } from "./status";

/** A message that can be sent. `templateId` is 0 for one of the portal's own suggestions. */
type Choice = { templateId: number; title: string; name: string; phone: string; text: string; /** What goes with it from the office number. */ attached?: string };
type Props = {
  /** The business's part of the backend, such as /api/transport. */
  api: string;
  label: string;
  /** Worked out only when the button is pressed. */
  choices: () => Choice[];
  send: (values: { templateId: string; phone: string; message: string; own: string }) => Promise<{ id: number; errors: FormErrors }>;
  notify: (message: string) => void;
  /** The small version for a table. */
  row?: boolean;
};

/** Sends a message by hand, whether its template is on or off. Without a connected number it opens in the staff member's own WhatsApp. */
export function SendButton({ api, label, choices, send, notify, row }: Props) {
  const [open, setOpen] = useState<{ own: boolean; choices: Choice[] }>();
  const [chosen, setChosen] = useState(0);
  const letter = open?.choices[chosen];

  async function start() {
    const status = await fetch(`${api}/whatsapp`, { cache: "no-store" }).then((response) => (response.ok ? (response.json() as Promise<WhatsappStatus>) : null)).catch(() => null);
    setChosen(0);
    setOpen({ own: !status?.phone, choices: choices().filter(({ phone }) => phone) });
  }
  const close = () => setOpen(undefined);

  return (
    <>
      <button type="button" onClick={start} aria-label={row ? label : undefined} title={row ? "WhatsApp" : undefined} className={row ? "inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-ok-soft hover:text-ok" : secondaryClass}>
        <Icon name="message" className="size-4" />{!row && "WhatsApp"}
      </button>
      {open && !letter && <ConfirmDialog title="No message to send" message="Add a message on the WhatsApp page, or a phone number for the person who should get it." onClose={close} />}
      {open && letter && (
        <div className="text-left whitespace-normal">
          <FormDialog
            title="Send on WhatsApp"
            submitLabel={open.own ? "Open WhatsApp" : "Send message"}
            savingLabel="Sending"
            onSubmit={async ({ message }) => {
              // Opened first, as browsers block a window that opens after waiting
              if (open.own && message.trim()) window.open(whatsapp(message.trim(), letter.phone), "_blank", "noopener");
              const { id, errors } = await send({ templateId: String(letter.templateId), phone: letter.phone, message, own: open.own ? "yes" : "no" });
              if (id) notify(open.own ? `WhatsApp opened for ${letter.name}. Press send there.` : `Sending to ${letter.name}. See WhatsApp, Sent messages.`);
              return errors;
            }}
            onClose={close}
          >
            {(field) => (
              <div className="space-y-4 sm:col-span-2">
                {open.choices.length > 1 && <SelectField name="choice" label="Message" options={open.choices.map(({ title, name }, i) => [String(i), `${title}, to ${name}`])} onChange={(value) => { field("message").onChange(); setChosen(Number(value)); }} />}
                <p className="text-body text-ink">To <strong className="font-semibold">{letter.name}</strong>, {formatPhone(letter.phone)}</p>
                {!open.own && letter.attached && <p className="text-cell text-ink-meta">Attached: {letter.attached}</p>}
                <TextArea key={chosen} {...field("message")} label="Text" defaultValue={letter.text} rows={11} maxLength={MAX_MESSAGE} />
              </div>
            )}
          </FormDialog>
        </div>
      )}
    </>
  );
}
