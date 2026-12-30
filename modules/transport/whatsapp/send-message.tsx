"use client";

import { useState } from "react";
import { secondaryClass } from "@/components/ui/button";
import { ConfirmDialog, FormDialog, SelectField } from "@/components/ui/dialog";
import { TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { whatsapp } from "../../website/enquiry";
import { MAX_MESSAGE, type WhatsappStatus } from "../../whatsapp/status";
import { formatPhone } from "../contact";
import type { Trip } from "../ledger/ledger";
import { API, useTransport } from "../store";
import { letters } from "./message";

/** Sends one of the messages for a booking by hand, whether it is on or off. Without a connected number it opens in the staff member's own WhatsApp. */
export function SendMessage({ trip, notify }: { trip: Trip; notify: (message: string) => void }) {
  const lists = useTransport();
  const [open, setOpen] = useState<"portal" | "own">();
  const [chosen, setChosen] = useState(0);
  const choices = lists.templates.flatMap((template) => letters(template, trip, lists)).filter(({ phone }) => phone);
  const letter = choices[chosen] ?? choices[0];

  async function start() {
    const status = await fetch(`${API}/whatsapp`, { cache: "no-store" }).then((response) => (response.ok ? (response.json() as Promise<WhatsappStatus>) : null)).catch(() => null);
    setChosen(0);
    setOpen(status?.phone ? "portal" : "own");
  }
  const close = () => setOpen(undefined);

  return (
    <>
      <button type="button" onClick={start} className={secondaryClass}><Icon name="message" className="size-4" />WhatsApp</button>
      {open && !letter && <ConfirmDialog title="No message to send" message="Add a message on the WhatsApp page, or a phone number for the person who should get it." onClose={close} />}
      {open && letter && (
        <FormDialog
          title="Send on WhatsApp"
          submitLabel={open === "portal" ? "Send message" : "Open WhatsApp"}
          onSubmit={async ({ message }) => {
            // Opened first, as browsers block a window that opens after waiting
            if (open === "own" && message.trim()) window.open(whatsapp(message.trim(), letter.phone), "_blank", "noopener");
            const { id, errors } = await lists.send("POST", `/trips/${trip.id}/messages`, { templateId: String(letter.templateId), phone: letter.phone, message, own: open === "own" ? "yes" : "no" });
            if (id) notify(open === "own" ? `WhatsApp opened for ${letter.name}. Press send there.` : `Sending to ${letter.name}. See WhatsApp, Sent messages.`);
            return errors;
          }}
          onClose={close}
        >
          {(field) => (
            <div className="space-y-4 sm:col-span-2">
              <SelectField name="choice" label="Message" options={choices.map(({ title, name }, i) => [String(i), `${title}, to ${name}`])} onChange={(value) => { field("message").onChange(); setChosen(Number(value)); }} />
              <p className="text-body text-ink">To <strong className="font-semibold">{letter.name}</strong>, {formatPhone(letter.phone)}</p>
              <TextArea key={chosen} {...field("message")} label="Text" defaultValue={letter.text} rows={11} maxLength={MAX_MESSAGE} />
            </div>
          )}
        </FormDialog>
      )}
    </>
  );
}
