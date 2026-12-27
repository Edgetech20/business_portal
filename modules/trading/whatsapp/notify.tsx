"use client";

import { useState } from "react";
import { secondaryClass } from "@/components/ui/button";
import { FormDialog, type FormErrors } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { formatPhone } from "../../transport/contact";
import type { TradeContact } from "../lists";
import { useTrading } from "../store";
import { MAX_MESSAGE } from "./status";

/** Opens the message to read and change. Nothing is sent until Send is pressed. `row` is the small version for a table. */
export function NotifyButton({ contact, message, notify, row }: { contact: TradeContact; message: () => string; notify: (text: string) => void; row?: boolean }) {
  const { send } = useTrading();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Notify ${contact.name} on WhatsApp`} title="Notify on WhatsApp" className={row ? "inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-ok-soft hover:text-ok" : secondaryClass}>
        <Icon name="message" className="size-4" />{!row && "Notify"}
      </button>
      {open && (
        <div className="text-left whitespace-normal">
          <FormDialog
            title="Notify on WhatsApp"
            submitLabel="Send message"
            savingLabel="Sending"
            onSubmit={async ({ text }): Promise<FormErrors> => {
              if (!text.trim()) return { text: "Write a message." };
              await send("POST", "/whatsapp/send", { contactId: contact.id, text });
              notify(`Message sent to ${contact.name}`);
              return {};
            }}
            onClose={() => setOpen(false)}
          >
            {(field) => {
              const { error, ...text } = field("text");
              return (
                <div className="sm:col-span-2">
                  <p className="mb-4 text-body text-ink">To <strong className="font-semibold">{contact.name}</strong>, {formatPhone(contact.phone)}</p>
                  <label htmlFor={text.id} className="mb-1.5 block text-cell font-medium text-ink">Message</label>
                  <textarea {...text} defaultValue={message()} rows={12} maxLength={MAX_MESSAGE} aria-invalid={error ? true : undefined} className={`${inputClass} h-auto! w-full py-2.5 ${error ? "border-danger" : "border-field"}`} />
                  <p aria-live="polite" className="text-helper text-danger">{error}</p>
                </div>
              );
            }}
          </FormDialog>
        </div>
      )}
    </>
  );
}
