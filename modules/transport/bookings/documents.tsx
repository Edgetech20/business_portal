"use client";

import { useState } from "react";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { shortDate } from "../ledger/ledger-page";
import { fileLink, useTransport } from "../store";
import { DOCUMENT_TYPES, FILE_TYPES, MAX_FILE, type TripDocument } from "./booking";

/** The file as base64 text, to go inside JSON. */
const encode = (file: File) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => fail(new Error("This file could not be read. Choose it again."));
    reader.readAsDataURL(file);
  });

export function Documents({ trip, notify }: { trip: number; notify: (message: string) => void }) {
  const { documents, send } = useTransport();
  const [open, setOpen] = useState<"add" | TripDocument | null>(null);

  async function save({ type, number, ...rest }: FormValues) {
    const file = (rest as Record<string, unknown>).file;
    const chosen = file instanceof File && file.size ? file : undefined;
    if (chosen && chosen.size > MAX_FILE) return { file: "Choose a file smaller than 10 MB." }; // before sending it all
    const { id, errors } = await send("POST", `/trips/${trip}/documents`, { type, number, ...(chosen && { fileName: chosen.name, fileType: chosen.type, data: await encode(chosen) }) });
    if (id) notify(`${type} added`);
    return errors;
  }

  return (
    <>
      <DataTable
        title="Documents"
        noun={["document", "documents"]}
        icon="expense"
        rows={documents.filter((one) => one.trip === trip)}
        columns={[
          { label: "Type", cell: ({ type }) => type, value: ({ type }) => type },
          { label: "Number", cell: ({ number }) => number || "–", value: ({ number }) => number },
          { label: "File", cell: ({ file }) => file || "–", value: ({ file }) => file },
          { label: "Added", cell: ({ date }) => shortDate(date), value: ({ date }) => date },
        ]}
        name={({ type, number }) => `${type} ${number}`.trim()}
        emptyHint="Add the lorry receipt, invoice or proof of delivery."
        onAdd={() => setOpen("add")}
        action={({ id, file, type }) =>
          file && (
            <a href={fileLink(id)} target="_blank" rel="noopener" aria-label={`Open ${type}`} title="Open file" className="inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-band-blue hover:text-primary-deep">
              <Icon name="view" className="size-4" />
            </a>
          )
        }
        onDelete={setOpen}
      />
      {open === "add" && (
        <FormDialog title="Add document" submitLabel="Add document" onSubmit={save} onClose={() => setOpen(null)}>
          {(field) => (
            <>
              <SelectField name="type" label="Type" options={DOCUMENT_TYPES.map((type) => [type, type])} />
              <Field {...field("number")} label="Number" maxLength={40} />
              <div className="sm:col-span-2">
                <Field {...field("file")} label="File (optional)" type="file" accept={FILE_TYPES.join(",")} hint="PDF, JPG or PNG, up to 10 MB" className="py-2 file:mr-3 file:font-medium file:text-primary-deep" />
              </div>
            </>
          )}
        </FormDialog>
      )}
      {open && open !== "add" && (
        <ConfirmDialog
          title="Delete this document?"
          message={`${open.type}${open.number ? ` ${open.number}` : ""} will be removed for good. This cannot be undone.`}
          confirm={{
            label: "Delete",
            danger: true,
            run: async () => {
              await send("DELETE", `/documents/${open.id}`);
              notify(`${open.type} deleted`);
            },
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
