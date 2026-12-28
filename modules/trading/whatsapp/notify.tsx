"use client";

import { useState } from "react";
import { secondaryClass } from "@/components/ui/button";
import { FormDialog, type FormErrors } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { formatPhone } from "../../transport/contact";
import { whatsapp } from "../../website/enquiry";
import type { TradeContact } from "../lists";
import { API, useTrading } from "../store";
import { MAX_MESSAGE, type WhatsappStatus } from "./status";

/** Opens the message to read and change. With a number connected in Settings, Send sends it from there. Otherwise, or if that fails, it opens in the staff member's own WhatsApp. `row` is the small version for a table. */
export function NotifyButton({ contact, message, notify, row }: { contact: TradeContact; message: () => string; notify: (text: string) => void; row?: boolean }) {
  const { send } = useTrading();
  const [writing, setWriting] = useState<"portal" | "own">();
  async function write() {
    const status = await fetch(`${API}/whatsapp`, { cache: "no-store" }).then((response) => (response.ok ? (response.json() as Promise<WhatsappStatus>) : null)).catch(() => null);
    setWriting(status?.phone ? "portal" : "own");
  }
  function openOwn(text: string) {
    open(whatsapp(text.trim(), contact.phone), "_blank", "noopener");
    void send("POST", "/whatsapp/opened", { contactId: contact.id, text }).catch(() => {}); // for the system log
    notify(`WhatsApp opened for ${contact.name}. Press send there.`);
  }
  return (
    <>
      <button type="button" onClick={write} aria-label={`Notify ${contact.name} on WhatsApp`} title="Notify on WhatsApp" className={row ? "inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-ok-soft hover:text-ok" : secondaryClass}>
        <Icon name="message" className="size-4" />{!row && "Notify"}
      </button>
      {writing && (
        <div className="text-left whitespace-normal">
          <FormDialog
            title="Notify on WhatsApp"
            submitLabel={writing === "portal" ? "Send message" : "Open WhatsApp"}
            savingLabel="Sending"
            onSubmit={async ({ text }): Promise<FormErrors> => {
              if (!text.trim()) return { text: "Write a message." };
              if (writing === "own") openOwn(text);
              else {
                await send("POST", "/whatsapp/send", { contactId: contact.id, text });
                notify(`Message sent to ${contact.name}`);
              }
              return {};
            }}
            onClose={() => setWriting(undefined)}
          >
            {(field) => {
              const { error, ...text } = field("text");
              return (
                <div className="sm:col-span-2">
                  <p className="mb-4 text-body text-ink">To <strong className="font-semibold">{contact.name}</strong>, {formatPhone(contact.phone)}</p>
                  <label htmlFor={text.id} className="mb-1.5 block text-cell font-medium text-ink">Message</label>
                  <textarea {...text} defaultValue={message()} rows={12} maxLength={MAX_MESSAGE} aria-invalid={error ? true : undefined} className={`${inputClass} h-auto! w-full py-2.5 ${error ? "border-danger" : "border-field"}`} />
                  <p aria-live="polite" className="text-helper text-danger">{error}</p>
                  {writing === "portal" && <button type="button" onClick={() => openOwn((document.getElementById(text.id) as HTMLTextAreaElement).value)} className="mt-2 text-cell text-primary hover:underline">Open in my own WhatsApp instead</button>}
                </div>
              );
            }}
          </FormDialog>
        </div>
      )}
    </>
  );
}
