"use client";

import { useState } from "react";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, ViewDialog, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { MODES, today } from "../ledger/ledger";
import { shortDate, TwoLines } from "../ledger/ledger-page";
import { useTransport } from "../store";
import { CATEGORIES, expenseRef, type Expense } from "./expense";

export function ExpensesPage() {
  const { expenses, send } = useTransport();
  const [open, setOpen] = useState<{ mode: "view" | "form" | "delete"; row?: Expense } | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const close = () => setOpen(null);
  const row = open?.row;
  const ref = row && expenseRef(row.id);

  async function save(values: FormValues) {
    const { id, errors } = await (row ? send("PUT", `/expenses/${row.id}`, values) : send("POST", "/expenses", values));
    if (!id) return errors;
    if (!row) setAdded(id);
    notify(`${expenseRef(id)} ${row ? "updated" : "added"}`);
    return errors;
  }

  return (
    <>
      <DataTable
        noun={["expense", "expenses"]}
        icon="expense"
        rows={expenses}
        columns={[
          { label: "Expense", cell: ({ id }) => expenseRef(id), value: ({ id }) => expenseRef(id), compare: (a, b) => b.date.localeCompare(a.date) || b.id - a.id },
          { label: "Date", cell: ({ date }) => shortDate(date), value: ({ date }) => date },
          { label: "Category", cell: ({ category, note }) => (note ? <TwoLines top={category} below={note} /> : category), value: ({ category, note }) => [category, note].filter(Boolean).join(", "), compare: (a, b) => a.category.localeCompare(b.category) },
          { label: "Paid to", cell: ({ paidTo }) => paidTo || "–", value: ({ paidTo }) => paidTo },
          { label: "Paid by", cell: ({ mode, reference }) => (reference ? <TwoLines top={mode} below={reference} /> : mode), value: ({ mode, reference }) => [mode, reference].filter(Boolean).join(", ") },
          { label: "Amount", cell: ({ amount }) => <span className="font-semibold text-ink">{rupees(amount)}</span>, value: ({ amount }) => amount, compare: (a, b) => a.amount - b.amount, right: true },
        ]}
        name={({ id }) => expenseRef(id)}
        emptyHint="Add office and running costs such as rent and salaries."
        search={{ hint: "Search expense, name or note", text: ({ id, category, paidTo, mode, reference, note }) => [expenseRef(id), category, paidTo, mode, reference, note].join(" ") }}
        filter={{ label: "All categories", options: CATEGORIES.map((one) => [one, one]), match: ({ category }, choice) => category === choice }}
        date={({ date }) => date}
        exportName="expenses"
        added={added}
        onAdd={() => setOpen({ mode: "form" })}
        view={(one) => setOpen({ mode: "view", row: one })}
        onDelete={(one) => setOpen({ mode: "delete", row: one })}
      />
      {open?.mode === "view" && row && (
        <ViewDialog
          title={ref!}
          onEdit={() => setOpen({ mode: "form", row })}
          onClose={close}
          facts={[["Category", row.category], ["Amount", rupees(row.amount)], ["Date", shortDate(row.date)], ["Paid to", row.paidTo], ["Paid by", row.mode], ["Reference number", row.reference], ["Note", row.note]]}
        />
      )}
      {open?.mode === "form" && (
        <FormDialog title={row ? `Edit expense, ${ref}` : "Add expense"} submitLabel={row ? "Save changes" : "Add expense"} onSubmit={save} onClose={close}>
          {(field) => (
            <>
              <SelectField {...field("category")} label="Category" defaultValue={row?.category} options={[["", "Choose a category"], ...CATEGORIES.map((one): [string, string] => [one, one])]} />
              <Field {...field("amount")} label="Amount in ₹" inputMode="numeric" defaultValue={row?.amount} maxLength={14} />
              <Field {...field("date")} label="Date" type="date" defaultValue={row?.date ?? today()} max={today()} />
              <Field {...field("paidTo")} label="Paid to (optional)" defaultValue={row?.paidTo} maxLength={60} />
              <SelectField name="mode" label="Paid by" defaultValue={row?.mode} options={MODES.map((mode) => [mode, mode])} />
              <Field {...field("reference")} label="Reference number (optional)" defaultValue={row?.reference} maxLength={40} />
              <div className="sm:col-span-2">
                <Field {...field("note")} label="Note (optional)" defaultValue={row?.note} maxLength={200} />
              </div>
            </>
          )}
        </FormDialog>
      )}
      {open?.mode === "delete" && row && (
        <ConfirmDialog
          title="Delete this expense?"
          message={`${ref}, ${row.category} of ${rupees(row.amount)}, will be removed for good. This cannot be undone.`}
          confirm={{
            label: "Delete",
            danger: true,
            run: async () => {
              await send("DELETE", `/expenses/${row.id}`);
              notify(`${ref} deleted`);
            },
          }}
          onClose={close}
        />
      )}
      {toast}
    </>
  );
}
