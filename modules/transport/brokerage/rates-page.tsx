"use client";

import { useState } from "react";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, ViewDialog, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { useTransport } from "../store";
import { TYRE_OPTIONS } from "../transporters/transporter";
import type { Rate } from "./rates";

const nameOf = ({ tyres, tonnes }: Pick<Rate, "tyres" | "tonnes">) => `${tyres} tyres, up to ${tonnes} t`;

/** Fixed brokerage by lorry size. A booking keeps its own amount, so changing a rate affects new bookings only. */
export function RatesPage() {
  const { rates, send } = useTransport();
  const [open, setOpen] = useState<{ mode: "view" | "form" | "delete"; row?: Rate } | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const close = () => setOpen(null);
  const row = open?.row;

  async function save(values: FormValues) {
    const { id, errors } = await (row ? send("PUT", `/rates/${row.id}`, values) : send("POST", "/rates", values));
    if (!id) return errors;
    if (!row) setAdded(id);
    notify(`Rate for ${values.tyres} tyres ${row ? "updated" : "added"}`);
    return errors;
  }

  return (
    <>
      <DataTable
        noun={["rate", "rates"]}
        icon="brokerage"
        rows={rates}
        columns={[
          { label: "Tyres", cell: ({ tyres }) => `${tyres} tyres`, value: ({ tyres }) => tyres, compare: (a, b) => a.tyres - b.tyres || a.tonnes - b.tonnes },
          { label: "Capacity up to", cell: ({ tonnes }) => `${tonnes} t`, value: ({ tonnes }) => tonnes, compare: (a, b) => a.tonnes - b.tonnes, right: true },
          { label: "Brokerage per trip", cell: ({ amount }) => <span className="font-semibold text-ink">{rupees(amount)}</span>, value: ({ amount }) => amount, compare: (a, b) => a.amount - b.amount, right: true },
        ]}
        name={nameOf}
        emptyHint="Add the brokerage you charge for each lorry size."
        search={{ hint: "Search tyres or capacity", text: nameOf }}
        exportName="brokerage-rates"
        added={added}
        onAdd={() => setOpen({ mode: "form" })}
        view={(one) => setOpen({ mode: "view", row: one })}
        onDelete={(one) => setOpen({ mode: "delete", row: one })}
      />
      {open?.mode === "view" && row && (
        <ViewDialog title={nameOf(row)} onEdit={() => setOpen({ mode: "form", row })} onClose={close} facts={[["Tyres", row.tyres], ["Capacity up to", `${row.tonnes} tonnes`], ["Brokerage per trip", rupees(row.amount)]]} />
      )}
      {open?.mode === "form" && (
        <FormDialog title={row ? "Edit rate" : "Add rate"} submitLabel={row ? "Save changes" : "Add rate"} onSubmit={save} onClose={close}>
          {(field) => (
            <>
              <SelectField {...field("tyres")} label="Tyres" defaultValue={row && String(row.tyres)} options={TYRE_OPTIONS} />
              <Field {...field("tonnes")} label="Capacity up to, in tonnes" inputMode="decimal" defaultValue={row?.tonnes} maxLength={6} />
              <Field {...field("amount")} label="Brokerage per trip in ₹" inputMode="numeric" defaultValue={row?.amount} maxLength={14} hint={row && "Bookings already made keep their amount."} />
            </>
          )}
        </FormDialog>
      )}
      {open?.mode === "delete" && row && (
        <ConfirmDialog
          title="Delete this rate?"
          message={`The rate for ${nameOf(row)} will be removed. Bookings already made keep their amount.`}
          confirm={{
            label: "Delete",
            danger: true,
            run: async () => {
              await send("DELETE", `/rates/${row.id}`);
              notify(`Rate for ${nameOf(row)} deleted`);
            },
          }}
          onClose={close}
        />
      )}
      {toast}
    </>
  );
}
